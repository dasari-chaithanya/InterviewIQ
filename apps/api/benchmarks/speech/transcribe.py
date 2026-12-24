"""Transcribes every recording of a manifest with faster-whisper, with and without word hints.

    python transcribe.py <folder> [--model small] [--measure-only]

The manifest is a list of {"audio", "speaker", "group", "question", "said"}. "said" is what
the person really said, checked by a human. Writes transcripts.json next to it.
--measure-only counts the mistakes again without the slow transcription.
"""
import argparse
import json
from collections.abc import Iterator
from pathlib import Path

from compare_text import corrected_versions, measure
from questions import HERE, load_questions

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("folder", type=Path)
parser.add_argument("--model", default="small")
parser.add_argument("--measure-only", action="store_true")
args = parser.parse_args()

questions = load_questions()
output = args.folder / "transcripts.json"


def transcribe_all() -> Iterator[dict]:
    from faster_whisper import WhisperModel

    model = WhisperModel(args.model, compute_type="int8")
    subjects = ", ".join(json.loads((HERE / "subject-words.json").read_text("utf-8"))["words"])

    def transcribe(audio: str, hints: str | None) -> str:
        segments, _ = model.transcribe(audio, language="en", beam_size=5, hotwords=hints)
        return "".join(segment.text for segment in segments).strip()

    for entry in json.loads((args.folder / "manifest.json").read_text("utf-8")):
        audio, question = str(args.folder / entry["audio"]), questions[entry["question"]]["question"]
        yield {**entry, "texts": {
            "plain": transcribe(audio, None),
            "questionHints": transcribe(audio, question),
            "subjectHints": transcribe(audio, f"{subjects}. {question}"),
        }}


rows = []
for index, row in enumerate(json.loads(output.read_text("utf-8")) if args.measure_only else transcribe_all()):
    terms = questions[row["question"]]["terms"]
    row["errors"] = {name: measure(row["said"], text, terms) for name, text in row["texts"].items()}
    row["corrected"] = corrected_versions(row["said"], row["texts"]["plain"], terms, seed=index)
    rows.append(row)
    print(f"{index + 1} {row['audio']} {row['errors']['plain']}", flush=True)
    if not args.measure_only:
        output.write_text(json.dumps(rows, indent=2, ensure_ascii=False), "utf-8")
output.write_text(json.dumps(rows, indent=2, ensure_ascii=False), "utf-8")
