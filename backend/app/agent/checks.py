"""Plain-code checks of the agent's work. No language model is used here."""
import json
import re
from typing import Any, Optional

MARKER = "FINAL_ANSWER:"
NUMBER = re.compile(r"(?<![\w.])\d[\d,]*(?:\.\d+)?(?:[eE][+-]?\d+)?")
LIST_MARKER = re.compile(r"^\s*\d+[.)]\s+", re.MULTILINE)


def read_final_answer(stdout: str) -> tuple[Optional[dict], Optional[str]]:
    """Find the FINAL_ANSWER line. Returns (answer, None) or (None, reason)."""
    lines = [line.strip() for line in stdout.splitlines() if line.strip().startswith(MARKER)]
    if not lines:
        return None, f'The script did not print a line starting with "{MARKER}".'
    try:
        # NaN and Infinity are not valid JSON, so they become null (= missing)
        answer = json.loads(lines[-1][len(MARKER):], parse_constant=lambda _: None)
    except json.JSONDecodeError as e:
        return None, f"The {MARKER} line is not valid JSON: {e.msg}."
    if not isinstance(answer, dict) or "answer" not in answer:
        return None, f'The {MARKER} JSON must be an object with the key "answer".'
    if is_empty(answer["answer"]):
        return None, "The answer is empty or missing (null, NaN or no rows)."
    return answer, None


def is_empty(value: Any) -> bool:
    if isinstance(value, dict):
        return all(is_empty(v) for v in value.values())
    if isinstance(value, list):
        return all(is_empty(v) for v in value)
    return value is None or (isinstance(value, str) and not value.strip())


def unsupported_numbers(text: str, *sources: str) -> list[str]:
    """Numbers in the text that appear in none of the sources. Rounding is allowed."""
    known = [_to_float(n) for source in sources for n in NUMBER.findall(source)]
    missing = []
    for number in NUMBER.findall(LIST_MARKER.sub("", text)):
        value = _to_float(number)
        decimals = len(number.split(".")[1]) if "." in number and "e" not in number.lower() else 0
        tolerance = 0.5 * 10 ** -decimals + 1e-9
        if not any(abs(value - k) <= tolerance for k in known):
            missing.append(number)
    return missing


def _to_float(number: str) -> float:
    return float(number.replace(",", ""))
