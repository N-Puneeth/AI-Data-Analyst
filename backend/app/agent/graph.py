"""The agent loop: plan -> write code -> run -> observe -> review -> explain.

    plan --> write_code --> run_code --> observe --> review --> explain
                 ^                          |           |
                 +------ problem -----------+-----------+
                 (at most 4 attempts, then give_up)
"""
import json
import logging
import time
from contextlib import contextmanager
from typing import Any, Callable, Optional, Type, TypedDict

from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, ValidationError

from app.agent import prompts
from app.agent.checks import read_final_answer, unsupported_numbers
from app.agent.llm import LLMError
from app.agent.sandbox import RunResult, SandboxError
from app.services.code_validator import CodeValidationError, extract_code_from_response, validate_python_code

logger = logging.getLogger(__name__)
MAX_ATTEMPTS = 4


class AgentState(TypedDict, total=False):
    # Input
    question: str
    profile: dict
    history: list[dict]
    file_path: str
    # Work in progress
    full_question: str  # the question, rewritten so that follow-ups make sense
    plan: str
    attempts: list[dict]  # one entry per script: code, output, answer, problem
    result: RunResult  # result of the newest script
    problem: Optional[str]  # why the newest script was not accepted
    # Final result
    status: str  # success, clarify, cannot_answer or gave_up
    reply: str


class DataAgent:
    """llm needs generate(), sandbox needs run(). Both are parameters, so tests can use fakes."""

    def __init__(
        self,
        llm,
        sandbox,
        on_step: Callable[[dict], None] = lambda step: None,
        should_stop: Callable[[], bool] = lambda: False,
    ):
        self.llm = llm
        self.sandbox = sandbox
        self.on_step = on_step
        self.should_stop = should_stop
        self.steps: list[dict] = []
        self.input_tokens = 0
        self.output_tokens = 0
        self.graph = self._build_graph()

    def _build_graph(self):
        graph = StateGraph(AgentState)
        for node in (self.plan, self.write_code, self.run_code, self.observe, self.review, self.explain, self.give_up):
            graph.add_node(node.__name__, node)
        graph.add_edge(START, "plan")
        graph.add_conditional_edges("plan", self.after_plan, ["write_code", END])
        graph.add_edge("write_code", "run_code")
        graph.add_edge("run_code", "observe")
        graph.add_conditional_edges("observe", self.after_observe, ["review", "write_code", "give_up"])
        graph.add_conditional_edges("review", self.after_review, ["explain", "write_code", "give_up"])
        graph.add_edge("explain", END)
        graph.add_edge("give_up", END)
        return graph.compile()

    def run(self, question: str, profile: dict, file_path: str, history: Optional[list[dict]] = None) -> dict:
        """Answer one question. Always returns a result, also when it was stopped or failed."""
        started = time.time()
        state: AgentState = {
            "question": question, "profile": profile, "file_path": file_path,
            "history": history or [], "attempts": [], "problem": None,
        }
        status = reply = None
        try:
            # stream() gives control back after every node, which is where Stop takes effect
            for state in self.graph.stream(state, stream_mode="values", config={"recursion_limit": 50}):
                if self.should_stop() and "status" not in state:
                    status, reply = "stopped", "Stopped. No answer was produced."
                    break
        except (LLMError, SandboxError):
            logger.exception("Agent run failed")
            if self.should_stop():
                status, reply = "stopped", "Stopped. No answer was produced."
            else:
                status = "error"
                reply = "The AI or sandbox service is not available right now. Please try again in a few minutes."

        status = status or state["status"]
        attempts = state["attempts"]
        last = attempts[-1] if attempts else {}
        result = state.get("result")
        return {
            "status": status,
            "reply": reply or state["reply"],
            "code": last.get("code"),
            "output": last.get("output", ""),
            "answer": last.get("answer") if status == "success" else None,
            "images": result.images if result and status == "success" else [],
            "attempts": attempts,
            "steps": self.steps,
            "input_tokens": self.input_tokens,
            "output_tokens": self.output_tokens,
            "seconds": round(time.time() - started, 1),
        }

    # ---------- Nodes (each returns only the state it changes) ----------

    def plan(self, state: AgentState) -> dict:
        with self._step("plan", "Understanding the question") as step:
            plan = self._ask_json(prompts.Plan, prompts.PLAN.format(
                profile=prompts.profile_as_data(state["profile"]),
                history=prompts.as_data(state["history"]),
                question=state["question"],
            ))
            if plan.action == "analyze":
                step["detail"] = plan.plan
                return {"full_question": plan.question or state["question"], "plan": plan.plan}

            step["detail"] = "Needs more information" if plan.action == "clarify" else "The dataset cannot answer this"
            default = "Could you give more detail?" if plan.action == "clarify" else "The dataset does not contain the needed data."
            return {"status": plan.action, "reply": plan.message or default}

    def write_code(self, state: AgentState) -> dict:
        number = len(state["attempts"]) + 1
        title = "Writing Python code" if number == 1 else f"Fixing the code (attempt {number} of {MAX_ATTEMPTS})"
        with self._step("write_code", title) as step:
            feedback = ""
            if state["problem"]:
                feedback = prompts.FEEDBACK.format(
                    problem=prompts.as_data(state["problem"]),
                    code=prompts.as_data(state["attempts"][-1]["code"]),
                )
            path = state["file_path"]
            reader = "pd.read_csv" if path.endswith(".csv") else "pd.read_excel"
            text = self._ask(prompts.WRITE.format(
                question=state["full_question"],
                plan=state["plan"],
                profile=prompts.profile_as_data(state["profile"]),
                history=prompts.as_data(state["history"]),
                feedback=feedback,
                load_code=f'df = {reader}("{path}"), then df.columns = df.columns.astype(str)',
            ))
            code = extract_code_from_response(text)
            step["detail"] = f"Lines: {len(code.splitlines())}"
            attempt = {"code": code, "output": "", "answer": None, "problem": None}
            return {"attempts": state["attempts"] + [attempt], "problem": None}

    def run_code(self, state: AgentState) -> dict:
        with self._step("run_code", "Running the code in a sandbox") as step:
            code = state["attempts"][-1]["code"]
            try:
                validate_python_code(code, dataset_path=state["file_path"])
                result = self.sandbox.run(code)
            except CodeValidationError as e:
                result = RunResult(error=f"Blocked before running: {e}")
            if result.error:
                step["status"] = "problem"
                step["detail"] = result.error[:300]
            return {"result": result}

    def observe(self, state: AgentState) -> dict:
        """Plain code decides here whether the run worked. The model is not asked."""
        with self._step("observe", "Checking the output") as step:
            result = state["result"]
            answer, problem = read_final_answer(result.stdout)
            step["detail"] = problem or "Found a final answer"
            if result.error:
                problem = f"{result.error}\n{result.traceback[-1500:]}".strip()
                step["detail"] = "The script failed, so its output is not used"
                answer = None
            if problem:
                step["status"] = "problem"
            return self._finish_attempt(state, output=result.stdout[:10_000], answer=answer, problem=problem)

    def review(self, state: AgentState) -> dict:
        with self._step("review", "Reviewing columns, filters and calculation") as step:
            attempt = state["attempts"][-1]
            review = self._ask_json(prompts.Review, prompts.REVIEW.format(
                question=state["full_question"],
                profile=prompts.profile_as_data(state["profile"]),
                code=prompts.as_data(attempt["code"]),
                output=prompts.as_data(attempt["output"]),
            ))
            if review.approved:
                step["detail"] = "Approved"
                return {}
            problem = "Review: " + (review.problem or "the script does not answer the question correctly")
            step["status"] = "problem"
            step["detail"] = problem[:300]
            return self._finish_attempt(state, problem=problem)

    def explain(self, state: AgentState) -> dict:
        with self._step("explain", "Writing the answer") as step:
            attempt = state["attempts"][-1]
            feedback = ""
            for _ in range(2):
                reply = self._ask(prompts.EXPLAIN.format(
                    question=state["full_question"],
                    output=prompts.as_data(attempt["output"]),
                    feedback=feedback,
                )).strip()
                wrong = unsupported_numbers(reply, attempt["output"], state["question"], state["full_question"])
                if reply and not wrong:
                    return {"status": "success", "reply": reply}
                feedback = f"- Your last text used numbers that are not in the output: {', '.join(wrong)}. Do not use them."

            # The model kept using unknown numbers, so show the computed answer itself
            step["detail"] = "Showing the computed result directly"
            answer = json.dumps(attempt["answer"]["answer"], indent=2, ensure_ascii=False)
            return {"status": "success", "reply": f"The computed result is:\n\n```\n{answer}\n```"}

    def give_up(self, state: AgentState) -> dict:
        with self._step("give_up", "Stopping without an answer") as step:
            step["status"] = "problem"
            problem = state["problem"].splitlines()[0][:300]
            return {
                "status": "gave_up",
                "reply": f"I could not get a reliable answer after {MAX_ATTEMPTS} attempts, so I will not guess.\n\n"
                         f"Last problem: `{problem.replace('`', chr(39))}`\n\n"
                         "Try asking a simpler question or naming the exact columns to use.",
            }

    # ---------- Routes ----------

    def after_plan(self, state: AgentState) -> str:
        return END if "status" in state else "write_code"

    def after_observe(self, state: AgentState) -> str:
        return self._retry_or_give_up(state) if state["problem"] else "review"

    def after_review(self, state: AgentState) -> str:
        return self._retry_or_give_up(state) if state["problem"] else "explain"

    def _retry_or_give_up(self, state: AgentState) -> str:
        return "write_code" if len(state["attempts"]) < MAX_ATTEMPTS else "give_up"

    # ---------- Helpers ----------

    def _finish_attempt(self, state: AgentState, **changes: Any) -> dict:
        """Update the newest attempt and remember its problem."""
        attempts = state["attempts"][:-1] + [{**state["attempts"][-1], **changes}]
        return {"attempts": attempts, "problem": changes["problem"]}

    def _ask(self, prompt: str, schema: Optional[Type[BaseModel]] = None) -> str:
        reply = self.llm.generate(prompts.SYSTEM, prompt, schema)
        self.input_tokens += reply.input_tokens
        self.output_tokens += reply.output_tokens
        return reply.text

    def _ask_json(self, schema: Type[BaseModel], prompt: str):
        for _ in range(2):
            try:
                return schema.model_validate_json(self._ask(prompt, schema))
            except ValidationError:
                logger.warning("The model returned invalid JSON for %s", schema.__name__)
        raise LLMError(f"No valid {schema.__name__} after 2 tries")

    @contextmanager
    def _step(self, name: str, title: str):
        """Report a step when it starts and when it ends, with its time and tokens."""
        step = {"id": len(self.steps) + 1, "name": name, "title": title, "detail": "", "status": "running"}
        self.steps.append(step)
        self.on_step(dict(step))
        started, tokens = time.time(), self.input_tokens + self.output_tokens
        try:
            yield step
        except Exception:
            step["status"] = "problem"
            step["detail"] = "Interrupted" if self.should_stop() else "Service not available"
            raise
        finally:
            if step["status"] == "running":
                step["status"] = "done"
            step["seconds"] = round(time.time() - started, 1)
            step["tokens"] = self.input_tokens + self.output_tokens - tokens
            self.on_step(dict(step))
