"""Reads every answer aloud with computer voices and writes a manifest for transcribe.py.

    python make_voices.py <folder> --voice <en_GB-vctk-medium.onnx>

The voices were trained on speakers of the VCTK corpus. They are stand-ins for a first
trial. For the real study, write the same manifest for recordings of people.
"""
import argparse
import json
import wave
from pathlib import Path

from piper import PiperVoice
from piper.config import SynthesisConfig

from questions import load_questions

SPEAKERS = {"p248": "Indian", "p251": "Indian", "p376": "Indian", "p225": "British", "p226": "British", "p232": "British"}

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("folder", type=Path)
parser.add_argument("--voice", required=True)
args = parser.parse_args()
args.folder.mkdir(parents=True, exist_ok=True)

voice = PiperVoice.load(args.voice)
manifest = []
for number, item in enumerate(load_questions()):
    for speaker, group in SPEAKERS.items():
        name = f"q{number:02}-{speaker}.wav"
        with wave.open(str(args.folder / name), "wb") as wav:
            config = SynthesisConfig(speaker_id=voice.config.speaker_id_map[speaker])
            voice.synthesize_wav(item["answer"], wav, syn_config=config)
        manifest.append({"audio": name, "speaker": speaker, "group": group, "question": number, "said": item["answer"]})
(args.folder / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), "utf-8")
print(f"{len(manifest)} recordings in {args.folder}")
