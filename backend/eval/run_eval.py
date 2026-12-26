"""Measures the agent on 30 questions with known answers.

Both numbers come from the same run:
- first script only: is the answer of the first script correct?
- with self-correction: is the answer that the user sees correct?

    python -m eval.run_eval --dry-run    show questions and correct answers (free)
    python -m eval.run_eval --yes        real run, uses your Gemini and E2B quota
"""
import argparse
import json
import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path

from app.agent.graph import DataAgent
from app.agent.llm import GeminiLLM
from app.agent.sandbox import E2BSandbox
from app.core.config import settings
from app.services.profiler import profile_dataset
from eval.questions import is_correct, make_data, make_questions

REMOTE_FILE = "/home/user/dataset.csv"
RESULTS_DIR = Path(__file__).parent / "results"
LEVELS = ["easy", "medium", "hard", "unanswerable"]


def evaluate(item: dict, profile: dict, llm, sandbox) -> dict:
    """Run one question and score the first script and the final answer."""
    try:
        result = DataAgent(llm, sandbox).run(item["question"], profile, REMOTE_FILE)
    finally:
        sandbox.kill()

    if item["expected"] is None:
        # Planning comes before the first script, so both scores are the same here
        first_correct = final_correct = result["status"] == "cannot_answer"
    else:
        first = result["attempts"][0]["answer"] if result["attempts"] else None
        first_correct = bool(first) and is_correct(first["answer"], item["expected"])
        final_correct = bool(result["answer"]) and is_correct(result["answer"]["answer"], item["expected"])

    result.pop("images")
    return {**item, "first_correct": first_correct, "final_correct": final_correct, "result": result}


def summarize(rows: list[dict], model: str) -> str:
    """The report as Markdown."""
    def line(name, group):
        n = len(group)
        first = sum(r["first_correct"] for r in group)
        final = sum(r["final_correct"] for r in group)
        seconds = sum(r["result"]["seconds"] for r in group) / n
        tokens = sum(r["result"]["input_tokens"] + r["result"]["output_tokens"] for r in group) / n
        return f"| {name} | {n} | {first}/{n} ({first / n:.0%}) | {final}/{n} ({final / n:.0%}) | {seconds:.1f} | {tokens:,.0f} |"

    lines = [
        f"Model: `{model}`, {datetime.now():%Y-%m-%d}", "",
        "| Level | Questions | First script only | With self-correction | Avg. seconds | Avg. tokens |",
        "|---|---|---|---|---|---|",
    ]
    for level in LEVELS:
        group = [r for r in rows if r["level"] == level]
        if group:
            lines.append(line(level, group))
    answerable = [r for r in rows if r["expected"] is not None]
    if answerable:
        lines.append(line("**answerable**", answerable))
    lines.append(line("**all**", rows))

    fixed = [r["id"] for r in rows if r["final_correct"] and not r["first_correct"]]
    broken = [r["id"] for r in rows if r["first_correct"] and not r["final_correct"]]
    service = [r["id"] for r in rows if r["result"]["status"] == "error"]
    lines += ["", f"Fixed by self-correction: {fixed or 'none'}", f"Made worse by self-correction: {broken or 'none'}"]
    if service:
        lines.append(f"Counted as wrong because Gemini or E2B failed: {service}. Consider running again.")

    lines += ["", "Failures:"]
    failures = [r for r in rows if not r["final_correct"]]
    for r in failures:
        answer = (r["result"]["answer"] or {}).get("answer")
        lines.append(f"- #{r['id']} ({r['level']}, {r['result']['status']}): {r['question']} "
                     f"Expected `{r['expected']}`, got `{answer}`.")
    if not failures:
        lines.append("- none")
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--yes", action="store_true", help="really run and use API quota")
    parser.add_argument("--dry-run", action="store_true", help="only show questions and correct answers")
    parser.add_argument("--limit", type=int, default=30, help="run only the first N questions")
    parser.add_argument("--workers", type=int, default=2, help="questions at the same time (use 1 if you hit rate limits)")
    args = parser.parse_args()

    data = make_data()
    questions = make_questions(data)
    if args.dry_run:
        for q in questions:
            print(f"#{q['id']} [{q['level']}] {q['question']}\n    -> {q['expected']}")
        return
    questions = questions[:args.limit]
    if not args.yes:
        print(f"This sends {len(questions)} questions to {settings.GEMINI_MODEL}: at least 1 model call each, "
              "usually 4, at most 16, plus one E2B sandbox each. Add --yes to start.")
        return
    if not (settings.GEMINI_API_KEY and settings.E2B_API_KEY):
        raise SystemExit("GEMINI_API_KEY and E2B_API_KEY must be set in backend/.env")

    RESULTS_DIR.mkdir(exist_ok=True)
    name = f"{datetime.now():%Y%m%d-%H%M%S}"
    csv_bytes = data.to_csv(index=False).encode()
    profile = profile_dataset(csv_bytes, "dataset.csv")
    llm = GeminiLLM(settings.GEMINI_API_KEY, settings.GEMINI_MODEL)

    with tempfile.TemporaryDirectory() as folder:
        csv_file = Path(folder) / "dataset.csv"
        csv_file.write_bytes(csv_bytes)

        def work(item):
            row = evaluate(item, profile, llm, E2BSandbox(settings.E2B_API_KEY, str(csv_file), REMOTE_FILE))
            print(f"#{row['id']:>2} {row['level']:<12} first={row['first_correct']!s:<5} "
                  f"final={row['final_correct']!s:<5} {row['result']['status']} {row['result']['seconds']}s", flush=True)
            return row

        rows = []
        with ThreadPoolExecutor(max_workers=args.workers) as pool:
            for row in pool.map(work, questions):
                rows.append(row)
                # Saved after every question, so an interrupted run is not lost
                (RESULTS_DIR / f"{name}.json").write_text(json.dumps(rows, indent=2, ensure_ascii=False), encoding="utf-8")

    summary = summarize(rows, settings.GEMINI_MODEL)
    (RESULTS_DIR / f"{name}.md").write_text(summary, encoding="utf-8")
    print(f"\n{summary}\n\nSaved in {RESULTS_DIR}")


if __name__ == "__main__":
    main()
