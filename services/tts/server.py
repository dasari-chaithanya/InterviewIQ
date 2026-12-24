#!/usr/bin/env python3
"""Reference local TTS sidecar (Phase 3D).

Synthesizes interviewer response text to WAV with Piper (fully local,
no API key, no cloud). Stdlib-only HTTP layer (no FastAPI/uvicorn
dependency); the only third-party requirement is piper-tts itself
(see requirements.txt).

Contract:
  GET  /health                          -> {"status":"ok","voice":"<loaded or default>"}
  POST /synthesize?voice=<name>
    Body: JSON {"text": "..."} (Content-Type: application/json)
    X-TTS-Voice header overrides the voice
    -> 200 raw WAV bytes (Content-Type: audio/wav,
        X-TTS-Voice / X-TTS-Sample-Rate headers)
    -> 400 empty text / invalid JSON / text too long,
       404 unknown voice, 413 oversized body, 500 engine failure

Run:
  pip install -r requirements.txt
  python server.py [--host 127.0.0.1] [--port 8002] [--voice en_US-lessac-medium]
"""

import argparse
import io
import json
import os
import subprocess
import sys
import wave
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse, parse_qs

MAX_TEXT_CHARS = int(os.environ.get("TTS_SIDECAR_MAX_CHARS", "2000"))
MAX_BODY_BYTES = int(os.environ.get("TTS_SIDECAR_MAX_BODY_KB", "64")) * 1024
VOICE_DIR = os.environ.get("TTS_SIDECAR_VOICE_DIR", os.path.join(os.path.dirname(os.path.abspath(__file__)), "voices"))
DEFAULT_VOICE = os.environ.get("TTS_SIDECAR_VOICE", "en_US-lessac-medium")

try:
    from piper import PiperVoice
except ImportError:
    print(
        "ERROR: piper-tts is not installed.\n"
        "Install it with: pip install -r requirements.txt\n"
        "(CPU-only by default; for NVIDIA GPU synthesis install onnxruntime-gpu\n"
        " and pass --cuda. Voices download automatically on first use.)",
        file=sys.stderr,
    )
    sys.exit(2)

_VOICES: dict = {}


def voice_paths(name: str):
    base = os.path.join(VOICE_DIR, name)
    return base + ".onnx", base + ".onnx.json"


def ensure_voice(name: str) -> None:
    onnx, config = voice_paths(name)
    if os.path.exists(onnx) and os.path.exists(config):
        return
    os.makedirs(VOICE_DIR, exist_ok=True)
    # piper-tts ships a downloader module; fall back to a loud 404 if it fails.
    try:
        subprocess.run(
            [sys.executable, "-m", "piper.download_voices", name, "--download-dir", VOICE_DIR],
            check=True,
            capture_output=True,
            text=True,
            timeout=600,
        )
    except Exception as exc:
        raise LookupError(
            f"voice {name!r} is not installed in {VOICE_DIR} and automatic "
            f"download failed ({exc}). Download it manually, e.g. "
            f"`python -m piper.download_voices {name} --download-dir {VOICE_DIR}`."
        ) from exc
    if not (os.path.exists(onnx) and os.path.exists(config)):
        raise LookupError(
            f"voice {name!r} is not available after download attempt "
            f"(expected {onnx} and {config})."
        )


def get_voice(name: str):
    if name not in _VOICES:
        ensure_voice(name)
        onnx, _ = voice_paths(name)
        try:
            _VOICES[name] = PiperVoice.load(onnx)
        except Exception as exc:
            raise LookupError(f"voice {name!r} could not be loaded: {exc}") from exc
    return _VOICES[name]


def synthesize_wav(voice, text: str) -> tuple:
    """Render text to (wav_bytes, sample_rate) entirely in memory."""
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav_file:
        # piper-tts >= 1.3 exposes synthesize_wav (sets WAV params itself);
        # older releases used synthesize(text, wav_file) with caller-set params.
        if hasattr(voice, "synthesize_wav"):
            voice.synthesize_wav(text, wav_file)
        else:
            sample_rate = int(getattr(getattr(voice, "config", None), "sample_rate", 0) or 22050)
            wav_file.setnchannels(1)
            wav_file.setsampwidth(2)
            wav_file.setframerate(sample_rate)
            voice.synthesize(text, wav_file)
    data = buf.getvalue()
    with wave.open(io.BytesIO(data), "rb") as wav_file:
        sample_rate = wav_file.getframerate()
    return data, sample_rate


class Handler(BaseHTTPRequestHandler):
    server_version = "tts-sidecar/3d"

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _send_wav(self, data: bytes, voice_name: str, sample_rate: int) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "audio/wav")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-TTS-Voice", voice_name)
        self.send_header("X-TTS-Sample-Rate", str(sample_rate))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args) -> None:  # keep stdout clean for the API log pattern
        sys.stderr.write("tts-sidecar: " + " ".join(str(a) for a in args) + "\n")

    def do_GET(self) -> None:
        if urlparse(self.path).path == "/health":
            self._send_json(200, {"status": "ok", "voice": DEFAULT_VOICE})
        else:
            self._send_json(404, {"error": "not found"})

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path != "/synthesize":
            self._send_json(404, {"error": "not found"})
            return
        query = parse_qs(parsed.query)
        voice_name = (query.get("voice", [None]))[0]
        if not voice_name:
            voice_name = (self.headers.get("X-TTS-Voice") or "").strip() or DEFAULT_VOICE

        mime = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        if mime != "application/json":
            self._send_json(400, {"error": "expected JSON body {\"text\": \"...\"}"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0:
            self._send_json(400, {"error": "empty request body"})
            return
        if length > MAX_BODY_BYTES:
            self._send_json(413, {"error": "request body exceeds size limit"})
            return
        raw = self.rfile.read(length)
        try:
            payload = json.loads(raw.decode("utf-8"))
        except Exception:
            self._send_json(400, {"error": "invalid JSON body"})
            return
        text = (payload.get("text") if isinstance(payload, dict) else None) or ""
        text = text.strip()
        if not text:
            self._send_json(400, {"error": "field \"text\" must be a non-empty string"})
            return
        if len(text) > MAX_TEXT_CHARS:
            self._send_json(400, {"error": f"text exceeds {MAX_TEXT_CHARS} character limit"})
            return

        try:
            voice = get_voice(voice_name)
        except LookupError as exc:
            self._send_json(404, {"error": str(exc)})
            return

        try:
            data, sample_rate = synthesize_wav(voice, text)
        except Exception as exc:  # engine failure -> loud 500, never mock audio
            self._send_json(500, {"error": f"synthesis failed: {exc}"})
            return
        self._send_wav(data, voice_name, sample_rate)


def main() -> None:
    global DEFAULT_VOICE
    parser = argparse.ArgumentParser(description="Local TTS sidecar (Piper)")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8002)
    parser.add_argument("--voice", default=DEFAULT_VOICE)
    parser.add_argument("--no-preload", action="store_true",
                        help="skip voice preload (first request downloads/loads instead)")
    args = parser.parse_args()
    DEFAULT_VOICE = args.voice
    if not args.no_preload:
        # Preload the default voice so first requests are fast, then serve.
        get_voice(args.voice)
    server = HTTPServer((args.host, args.port), Handler)
    print(f"tts-sidecar listening on http://{args.host}:{args.port} (voice={args.voice})", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
