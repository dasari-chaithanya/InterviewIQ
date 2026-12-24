# Local Stack Startup & Demo Checklist (Phase 7)

Fully local. No cloud, no paid APIs, no OpenAI key required for the voice path.

## 1. Startup order

```powershell
# 0. Docker Desktop must be running first
docker ps

# 1. PostgreSQL + Redis (from apps/api)
docker compose up -d postgres redis

# 2. Ollama (model must be present)
ollama list            # expect qwen2.5:3b-instruct
ollama ps              # model loads on first request (~1-2 min cold)

# 3. STT sidecar — faster-whisper small (Python 3.12, needs faster-whisper)
python services/stt/server.py --host 127.0.0.1 --port 8001 --model small

# 4. TTS sidecar — Piper en_US-lessac-medium (needs piper-tts)
python services/tts/server.py --host 127.0.0.1 --port 8002 --voice en_US-lessac-medium

# 5. API (runs queue workers too)
npm run dev -w apps/api

# 6. Web
npm run dev -w apps/web
```

## 2. Health checks

```powershell
Test-NetConnection localhost -Port 5432  # postgres
Test-NetConnection localhost -Port 6379  # redis
Test-NetConnection localhost -Port 11434 # ollama
curl.exe -s http://127.0.0.1:8001/health # {"status":"ok"}
curl.exe -s http://127.0.0.1:8002/health # {"status":"ok","voice":"..."}
curl.exe -s http://localhost:8000/api/v1/health
```

## 3. Resource expectations (16 GB machine)

| Component | RAM | VRAM |
|---|---|---|
| Ollama qwen2.5:3b-instruct | ~2.3 GB | ~2.2 / 4 GB |
| faster-whisper small (CPU) | ~0.5–1 GB | — |
| Piper sidecar | ~0.4 GB | — |
| Docker (postgres+redis) | ~1–1.6 GB | — |
| Node API + Web dev | ~0.3–1.5 GB | — |

Keep ~2 GB free. Pause unrelated heavy jobs (e.g. ML training) during
verification — contention causes 2-minute Ollama stalls and 5s test timeouts.
Typical warm voice turn: ~25–30 s (Ollama-bound, not real-time).

## 4. Manual demo checklist

Instant interview:
1. Dashboard → Start New Interview → role/company → Generate Interview
2. Answer a question by voice (browser asks for mic on Start speaking)
3. Verify transcript + interviewer text + audio playback
4. Give a weak answer → verify at most one follow-up, then progression
5. Pause → reload page → Resume → state intact
6. Finish & Generate Report → wait for COMPLETED → real scores render

Scheduled interview:
7. Setup → Schedule for Later → pick future time → dashboard shows Scheduled
8. Open it → waiting room shows localized start time, Start disabled
9. API early-start returns 400 INTERVIEW_NOT_DUE (backend authority)
10. After due (or reschedule nearer) → Start Now → IN_PROGRESS

Report:
11. Refresh mid-evaluation → status-driven waiting, never fake completion
12. Completed report shows scores, per-question review, follow-ups, metrics
13. Expand a question → saved answer text visible; no answer keys anywhere
