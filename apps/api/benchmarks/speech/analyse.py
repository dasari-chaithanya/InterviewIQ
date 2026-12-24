"""Prints the error rates and score changes for each group of speakers.

    python analyse.py <folder> [--resample speaker|question]

Intervals come from 5000 bootstrap samples. Resample speakers for recordings of people.
Resample questions when there are only a few computer voices.
"""
import argparse
import json
import random
from pathlib import Path
from statistics import mean

COMPARISONS = [
    ("Transcript, against what was said", "plain", "said"),
    ("Every word right but written as a transcript, against what was said", "allCorrected", "said"),
    ("Every mistake corrected, against the transcript", "allCorrected", "plain"),
    ("Technical mistakes corrected, against the transcript", "technicalCorrected", "plain"),
    ("As many everyday mistakes corrected, against the transcript", "everydayCorrected", "plain"),
    ("Question as a hint, against the transcript", "questionHints", "plain"),
    ("Question and subject list as hints, against the transcript", "subjectHints", "plain"),
    ("Note to the scorer, against the transcript", "note", "plain"),
]
PASS_MARK = 60

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("folder", type=Path)
parser.add_argument("--resample", choices=["speaker", "question"], default="speaker")
args = parser.parse_args()


def read(name: str) -> list[dict]:
    return json.loads((args.folder / name).read_text("utf-8"))


def interval(rows: list[dict], value) -> str:
    clusters = {}
    for row in rows:
        clusters.setdefault(row[args.resample], []).append(row)
    names, rng = sorted(clusters), random.Random(1)
    samples = sorted(
        value([row for name in rng.choices(names, k=len(names)) for row in clusters[name]]) for _ in range(5000)
    )
    return f"{value(rows):6.1f}  ({samples[124]:.1f} to {samples[4874]:.1f})"


def error_rate(errors: str, total: str, version: str):
    return lambda rows: 100 * sum(r["errors"][version][errors] for r in rows) / sum(r["errors"][version][total] for r in rows)


def score_change(version: str, base: str):
    return lambda rows: mean(r["scores"][version] - r["scores"][base] for r in rows)


scores = {(r["speaker"], r["question"]): r["scores"] for r in read("scores.json")}
all_rows = [{**r, "scores": scores[r["speaker"], r["question"]]} for r in read("transcripts.json")]
for group in ["All", *sorted({r["group"] for r in all_rows})]:
    rows = [r for r in all_rows if group in ("All", r["group"])]
    print(f"\n{group}: {len(rows)} recordings, {len({r['speaker'] for r in rows})} speakers")
    for version in ("plain", "questionHints", "subjectHints"):
        print(f"  {version:14} words wrong %       {interval(rows, error_rate('wordErrors', 'words', version))}")
        print(f"  {version:14} technical missed %  {interval(rows, error_rate('termsMissed', 'terms', version))}")
    print("  average score  " + ", ".join(f"{v} {mean(r['scores'][v] for r in rows):.1f}" for v in rows[0]["scores"]))
    for label, version, base in COMPARISONS:
        print(f"  {label:70} {interval(rows, score_change(version, base))}")
    crossed = [r for r in rows if (r["scores"]["plain"] >= PASS_MARK) != (r["scores"]["said"] >= PASS_MARK)]
    print(f"  Pass or fail changed by the transcript: {len(crossed)} of {len(rows)}")
    print(f"  Mistakes corrected: technical {sum(r['corrected']['technicalCount'] for r in rows)}, everyday {sum(r['corrected']['everydayCount'] for r in rows)}")
