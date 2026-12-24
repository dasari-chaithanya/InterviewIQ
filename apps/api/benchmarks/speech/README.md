# Speech-to-text and answer scores

These scripts measure how many points a candidate loses when speech-to-text mishears them. People read the 12 complete answers in `../scoring/known-quality.json` aloud. Each recording is transcribed and scored, and the score is compared with the score of what was really said.

## Set up

You need Ollama with `qwen2.5:3b-instruct`, the Python packages of the two speech services, and `npm install` in the main folder.

```bash
pip install -r ../../../../services/stt/requirements.txt -r ../../../../services/tts/requirements.txt
```

## Prepare recordings

Put the audio files and a `manifest.json` in one folder. `recordings/` in this folder is ignored by Git, so voices never reach the repository.

```json
[{ "audio": "s01-q00.wav", "speaker": "s01", "group": "Telugu", "question": 0, "said": "When a function is created ..." }]
```

- `question` is the position in `known-quality.json`, starting at 0.
- `said` is what the person really said, checked by listening. It is not always the script.
- Use a number for each speaker, not a name. Ask for written consent first.

To try the scripts without recordings, let a computer read the answers. The voice file is [en_GB-vctk-medium](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_GB/vctk/medium).

```bash
python make_voices.py recordings/trial --voice en_GB-vctk-medium.onnx
```

## Run

```bash
python transcribe.py recordings/trial
npm run benchmark:speech -w apps/api -- benchmarks/speech/recordings/trial
python analyse.py recordings/trial --resample question
```

For recordings of people, leave out `--resample question`.

## What is compared

| Version | Text that is scored |
|---|---|
| `said` | What the person said |
| `plain` | The transcript |
| `allCorrected` | The transcript with every misheard word corrected, but its own punctuation |
| `technicalCorrected` | The transcript with its technical mistakes corrected |
| `everydayCorrected` | The transcript with as many everyday mistakes corrected |
| `questionHints` | A transcript made with the question as a hint, as the app does |
| `subjectHints` | A transcript made with the question and a list of 106 subject words as hints |
| `note` | The transcript, with a note to the scorer that words may be misheard |

`python -m unittest` tests how mistakes are counted.
