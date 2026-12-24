# Local STT sidecar (Phase 3A)

Reference speech-to-text service for the voice interview track. It is a
separate OS process by design: the Node API never loads ML models directly.

## What it is

- `server.py` — stdlib-only HTTP server + `faster-whisper` transcription.
- Contract: `POST /transcribe` with raw audio bytes, `GET /health` probe.
- Optional query parameters: `language`, and `hotwords` with text that is likely
  to be spoken. The API sends the question the candidate sees, never the
  expected answer.
- No mock output: engine failures return HTTP 500 with an error message.

## Install (developer machine only, not global infrastructure)

```bash
pip install -r requirements.txt
```

This installs `faster-whisper` (≈1 GB with dependencies). The transcription
model itself downloads from Hugging Face on first run (`small` ≈ 500 MB).
For NVIDIA GPU transcription, install a CUDA-enabled `ctranslate2` build per
https://github.com/SYSTRAN/faster-whisper — otherwise CPU is used.

Recommended model for a 16 GB RAM / 4 GB VRAM laptop: **`small`**.
`base` is faster but less accurate; `medium` needs ~5 GB and does not fit
alongside the Ollama LLM in VRAM.

## Run

```bash
python server.py --host 127.0.0.1 --port 8001 --model small
```

Environment overrides: `STT_SIDECAR_MODEL`, `STT_SIDECAR_MAX_AUDIO_MB`.

## Wire-up (API)

```bash
STT_PROVIDER=local
STT_BASE_URL=http://localhost:8001
STT_MODEL=small
STT_LANGUAGE=en
STT_TIMEOUT_MS=120000
STT_MAX_AUDIO_MB=25
```

These are validated in `apps/api/src/config/env.ts`. The API fails loudly
(`STT_UNAVAILABLE` / `STT_MODEL_NOT_FOUND`) when the sidecar is down or the
model is missing — there is intentionally no mock transcription fallback.

## Live test

```bash
STT_LIVE=1 npx jest tests/integration/stt-live.integration.test.ts
```

Skipped by default so the normal regression suite never depends on the
sidecar process.
