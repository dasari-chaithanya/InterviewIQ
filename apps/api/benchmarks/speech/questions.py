"""The questions, complete answers and technical words of the study."""
import json
from pathlib import Path

HERE = Path(__file__).parent


def load_questions() -> list[dict]:
    items = json.loads((HERE.parent / "scoring" / "known-quality.json").read_text("utf-8"))["items"]
    terms = json.loads((HERE / "technical-words.json").read_text("utf-8"))["terms"]
    return [
        {"question": item["question"], "answer": item["answers"]["complete"], "terms": words}
        for item, words in zip(items, terms, strict=True)
    ]
