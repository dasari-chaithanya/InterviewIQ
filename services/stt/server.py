#!/usr/bin/env python3
"""Reference local STT sidecar (Phase 3A).

Transcribes raw audio bytes with faster-whisper. Stdlib-only HTTP layer
(no FastAPI/uvicorn dependency); the only third-party requirement is
faster-whisper itself (see requirements.txt).

Contract:
  GET  /health                          -> {"status":"ok","model":"<loaded or default>"}
  POST /transcribe?model=<name>&language=<code>&hotwords=<words the speaker may use>
    Body: raw audio bytes
    Content-Type: audio MIME type (webm/mp4/mpeg/ogg/wav)
    -> 200 {"text": str, "language": str|omitted, "durationSeconds": float|omitted}
    -> 400 unsupported/empty audio, 404 unknown model, 413 oversized, 500 engine failure

Run:
  pip install -r requirements.txt
  python server.py [--host 127.0.0.1] [--port 8001] [--model small]
"""

import argparse
import json
import os
import sys
import tempfile
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse, parse_qs

SUPPORTED_MIME_PREFIXES = (
    "audio/webm",
    "audio/mp4",
    "audio/mpeg",
    "audio/ogg",
    "audio/wav",
    "audio/x-wav",
)
MAX_AUDIO_BYTES = int(os.environ.get("STT_SIDECAR_MAX_AUDIO_MB", "25")) * 1024 * 1024
SUFFIX_BY_MIME = {
    "audio/webm": ".webm",
    "audio/mp4": ".m4a",
    "audio/mpeg": ".mp3",
    "audio/ogg": ".ogg",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
}

try:
    from faster_whisper import WhisperModel
except ImportError:
    print(
        "ERROR: faster-whisper is not installed.\n"
        "Install it with: pip install -r requirements.txt\n"
        "(For NVIDIA GPU support see https://github.com/SYSTRAN/faster-whisper "
        "and install a CUDA-enabled ctranslate2 build.)",
        file=sys.stderr,
    )
    sys.exit(2)

_MODELS: dict = {}


def get_model(name: str):
    if name not in _MODELS:
        try:
            import torch

            device = "cuda" if torch.cuda.is_available() else "cpu"
        except ImportError:
            # torch is optional: without it transcription runs on CPU.
            device = "cpu"
        compute_type = "float16" if device == "cuda" else "int8"
        try:
            _MODELS[name] = WhisperModel(name, device=device, compute_type=compute_type)
        except Exception as exc:
            raise LookupError(f"model {name!r} is not available: {exc}") from exc
    return _MODELS[name]


class Handler(BaseHTTPRequestHandler):
    server_version = "stt-sidecar/3a"

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args) -> None:  # keep stdout clean for the API log pattern
        sys.stderr.write("stt-sidecar: " + " ".join(str(a) for a in args) + "\n")

    def do_GET(self) -> None:
        if urlparse(self.path).path == "/health":
            self._send_json(200, {"status": "ok"})
        else:
            self._send_json(404, {"error": "not found"})

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path != "/transcribe":
            self._send_json(404, {"error": "not found"})
            return
        query = parse_qs(parsed.query)
        model_name = (query.get("model", [None]))[0]
        if not model_name:
            model_name = (self.headers.get("X-STT-Model") or "").strip() or os.environ.get("STT_SIDECAR_MODEL", "small")
        language = (query.get("language", [None]))[0]
        if not language:
            language = (self.headers.get("X-STT-Language") or "").strip() or None

        hotwords = (query.get("hotwords", [None]))[0]

        mime = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        if not any(mime.startswith(p) for p in SUPPORTED_MIME_PREFIXES):
            self._send_json(400, {"error": f"unsupported audio content type {mime!r}"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0:
            self._send_json(400, {"error": "empty audio body"})
            return
        if length > MAX_AUDIO_BYTES:
            self._send_json(413, {"error": "audio exceeds size limit"})
            return
        data = self.rfile.read(length)
        if not data:
            self._send_json(400, {"error": "empty audio body"})
            return

        try:
            model = get_model(model_name)
        except LookupError as exc:
            self._send_json(404, {"error": str(exc)})
            return

        suffix = SUFFIX_BY_MIME.get(mime, ".wav")
        tmp_path = None
        try:
            with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
                tmp.write(data)
                tmp_path = tmp.name
            kwargs = {"beam_size": 5}
            if language:
                kwargs["language"] = language
            if hotwords:
                kwargs["hotwords"] = hotwords
            segments, info = model.transcribe(tmp_path, **kwargs)
            text = "".join(seg.text for seg in segments).strip()
            payload = {"text": text}
            if info.language:
                payload["language"] = info.language
            if info.duration:
                payload["durationSeconds"] = round(float(info.duration), 2)
            self._send_json(200, payload)
        except Exception as exc:  # engine failure -> loud 500, never mock data
            self._send_json(500, {"error": f"transcription failed: {exc}"})
        finally:
            if tmp_path and os.path.exists(tmp_path):
                os.remove(tmp_path)


def main() -> None:
    parser = argparse.ArgumentParser(description="Local STT sidecar (faster-whisper)")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8001)
    parser.add_argument("--model", default=os.environ.get("STT_SIDECAR_MODEL", "small"))
    args = parser.parse_args()
    # Preload the default model so first requests are fast, then serve.
    get_model(args.model)
    server = HTTPServer((args.host, args.port), Handler)
    print(f"stt-sidecar listening on http://{args.host}:{args.port} (model={args.model})", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
