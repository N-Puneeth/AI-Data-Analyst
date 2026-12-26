"""The evaluation itself must be right before its numbers mean anything."""
from collections import Counter

import pytest

from app.agent.sandbox import RunResult
from app.services.profiler import profile_dataset
from eval.questions import is_correct, make_data, make_questions
from eval.run_eval import evaluate, summarize
from tests.fakes import FakeLLM, FakeSandbox, ok

DATA = make_data()
QUESTIONS = make_questions(DATA)


def test_data_is_messy_and_repeatable():
    assert DATA.equals(make_data())
    assert DATA.duplicated().sum() == 18
    assert DATA["unit_price"].isna().any() and DATA["rating"].isna().any()
    assert DATA["unit_price"].dropna().str.startswith("$").all()


def test_thirty_questions_with_answers():
    assert Counter(q["level"] for q in QUESTIONS) == {"easy": 10, "medium": 8, "hard": 6, "unanswerable": 6}
    for q in QUESTIONS:
        assert (q["expected"] is None) == (q["level"] == "unanswerable")
        assert q["expected"] == q["expected"]  # not NaN


def test_total_revenue_without_pandas():
    """A second, plain-Python calculation of one expected answer."""
    rows = set(DATA.astype(str).itertuples(index=False, name=None))
    total = sum(int(r[5]) * float(r[6].replace("$", "").replace(",", "")) for r in rows if r[6] not in ("None", "nan"))
    expected = next(q["expected"] for q in QUESTIONS if "total revenue?" in q["question"])
    assert total == pytest.approx(expected)


@pytest.mark.parametrize("answer, expected, correct", [
    (12.35, 12.3456, True), ("1,234.50", 1234.5, True), (12.4, 12.3456, False), ("n/a", 5, False), (None, 5, False),
    ("west ", "West", True), ({"region": "West"}, "West", True), ("East", "West", False),
    ({"office": "Pen"}, {"Office": "Pen"}, True), ({"Office": "Pen", "X": "Y"}, {"Office": "Pen"}, False),
])
def test_scoring(answer, expected, correct):
    assert is_correct(answer, expected) is correct


def test_first_script_and_final_answer_are_scored_separately():
    profile = profile_dataset(DATA.to_csv(index=False).encode(), "x.csv")
    item = QUESTIONS[0]
    wrong_then_right = FakeSandbox(ok(1), ok(item["expected"]))
    fixed = evaluate(item, profile, FakeLLM(reviews=["Duplicates are missing", ""]), wrong_then_right)
    assert (fixed["first_correct"], fixed["final_correct"]) == (False, True)

    failed = evaluate(item, profile, FakeLLM(), FakeSandbox(RunResult(error="ValueError")))
    refused = evaluate(QUESTIONS[-1], profile, FakeLLM(action="cannot_answer"), FakeSandbox())
    assert not failed["final_correct"] and refused["final_correct"]

    report = summarize([fixed, failed, refused], "fake")
    assert "Fixed by self-correction: [1]" in report and "| **all** | 3 | 1/3 (33%) | 2/3 (67%) |" in report
