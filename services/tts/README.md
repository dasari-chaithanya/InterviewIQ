# Local TTS sidecar (Phase 3D)

Reference text-to-speech service for the voice interview track. It is a
separate OS process by design: the Node API never loads ML models directly.
The engine is [Piper](https://github.com/OHF-Voice/piper1-gpl) — a fast,
fully local neural TTS system (no API key, no cloud, no paid service).

## Why Piper (selection rationale)

| Option | Verdict |
|---|---|
| **Piper (chosen)** | CPU-only ONNX runtime, ~200–400 MB RAM, 10x+ realtime on CPU, ~60 MB per voice, MIT/GPL engine, auto-downloaded voices. Coexists with `qwen2.5:3b` (Ollama) + faster-whisper `small` in 16 GB RAM. |
| Coqui XTTS v2 | Rejected: ~2 GB model, needs GPU for realtime, heavy alongside the LLM. |
| Bark / Tortoise | Rejected: multi-GB, minutes-per-sentence on CPU. |
| espeak-ng | Rejected: robotic formant speech, poor interview experience. |
| Cloud TTS (OpenAI/ElevenLabs) | Rejected: violates the fully-local/free project constraint. |

Default voice: **`en_US-lessac-medium`** (natural US English, ~63 MB,
22.05 kHz). Any Piper voice works via `--voice` / `TTS_MODEL`.

## Requirements

- Python 3.9+ (3.10/3.12 verified on the dev machine)
- ~500 MB disk for `piper-tts` + one voice (one-time download)
- ~300–500 MB RAM while serving (CPU only; no GPU required)
- No GPU needed. Optional: `onnxruntime-gpu` + `--cuda` if a CUDA
  environment exists (not required, not used by default).

## Install and run (developer machine only)

```bash
pip install -r requirements.txt
python server.py [--host 127.0.0.1] [--port 8002] [--voice en_US-lessac-medium]
```

The default voice downloads automatically on first use into
`services/tts/voices/` (override with `TTS_SIDECAR_VOICE_DIR`).
Use `--no-preload` to defer the download to the first request.

## Contract

- `GET /health` → `{"status":"ok","voice":"<default>"}`
- `POST /synthesize[?voice=<name>]` with JSON `{"text": "..."}` and
  optional `X-TTS-Voice` header
  → `200` raw WAV bytes (`Content-Type: audio/wav`,
  `X-TTS-Voice` / `X-TTS-Sample-Rate` headers)
  → `400` empty/invalid/over-limit text, `404` unknown voice,
  `413` oversized body, `500` engine failure (never mock audio)

Environment knobs: `TTS_SIDECAR_VOICE`, `TTS_SIDECAR_VOICE_DIR`,
`TTS_SIDECAR_MAX_CHARS` (default 2000), `TTS_SIDECAR_MAX_BODY_KB`.
