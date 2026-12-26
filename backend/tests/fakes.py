"""Free stand-ins for Gemini and E2B."""
import json

from app.agent.llm import LLMReply
from app.agent.prompts import Plan, Review
from app.agent.sandbox import RunResult

GOOD_CODE = "```python\nimport json\nimport pandas as pd\nprint('total: 600')\n```"


def ok(answer=600, extra="total: 600\n"):
    """Output of a script that worked."""
    return RunResult(stdout=f'{extra}FINAL_ANSWER: {json.dumps({"answer": answer})}\n')


class FakeLLM:
    """Replies with prepared texts. The last text of a list is repeated."""

    def __init__(self, action="analyze", message="", codes=(GOOD_CODE,), reviews=("",), explanations=("The total is 600.",)):
        self.plan = Plan(action=action, question="What is the total sales?", plan="Sum the sales column", message=message)
        self.codes, self.reviews, self.explanations = list(codes), list(reviews), list(explanations)
        self.prompts = []  # (kind, prompt)

    def generate(self, system, prompt, schema=None):
        if schema is Plan:
            kind, text = "plan", self.plan.model_dump_json()
        elif schema is Review:
            problem = self._next(self.reviews)
            kind, text = "review", Review(approved=not problem, problem=problem).model_dump_json()
        elif prompt.startswith("Write a complete Python script"):
            kind, text = "write", self._next(self.codes)
        else:
            kind, text = "explain", self._next(self.explanations)
        self.prompts.append((kind, prompt))
        return LLMReply(text, input_tokens=10, output_tokens=5)

    def sent(self, kind):
        return [prompt for k, prompt in self.prompts if k == kind]

    @staticmethod
    def _next(items):
        return items.pop(0) if len(items) > 1 else items[0]


class FakeSandbox:
    """Returns prepared results. The last one is repeated."""

    def __init__(self, *results):
        self.results = list(results) or [ok()]
        self.scripts = []
        self.sandbox_id = "fake-sandbox"

    def run(self, code):
        self.scripts.append(code)
        return self.results.pop(0) if len(self.results) > 1 else self.results[0]

    def kill(self):
        self.sandbox_id = None
