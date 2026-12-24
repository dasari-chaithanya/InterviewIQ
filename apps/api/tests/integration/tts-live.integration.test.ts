import axios from 'axios';

/**
 * Gated LIVE test (Phase 3D): runs only when the operator explicitly opts
 * in AND the local Piper sidecar is actually installed and healthy.
 *
 *   LIVE_TTS=1 npx jest tests/integration/tts-live.integration.test.ts
 *
 * Requires: services/tts sidecar on TTS_BASE_URL (default
 * http://localhost:8002) with the default voice downloaded.
 */
const LIVE = process.env.LIVE_TTS === '1';
const BASE_URL = (process.env.TTS_BASE_URL || 'http://localhost:8002').replace(/\/$/, '');
const VOICE = process.env.TTS_MODEL || 'en_US-lessac-medium';

(LIVE ? describe : describe.skip)('Live local TTS sidecar (Phase 3D)', () => {
  beforeAll(async () => {
    // Loud failure when explicitly opted in but the sidecar is missing:
    // a "live" run must never silently pass without synthesizing.
    const health = await axios.get(`${BASE_URL}/health`, { timeout: 10000 }).catch(() => null);
    if (!health || health.status !== 200 || (health.data as { status?: string }).status !== 'ok') {
      throw new Error(
        `LIVE_TTS=1 but the TTS sidecar is not healthy at ${BASE_URL}/health. ` +
          'Start it: pip install -r services/tts/requirements.txt && python services/tts/server.py',
      );
    }
  }, 30000);

  it('synthesizes real WAV audio for a short interviewer line', async () => {
    const res = await axios.post(
      `${BASE_URL}/synthesize`,
      { text: 'Nice explanation. Let us move on when ready.' },
      {
        headers: { 'Content-Type': 'application/json', 'X-TTS-Voice': VOICE },
        timeout: 60000,
        responseType: 'arraybuffer',
        validateStatus: () => true,
      },
    );
    expect(res.status).toBe(200);
    expect(String(res.headers['content-type'])).toContain('audio/wav');
    const audio = Buffer.from(res.data as ArrayBuffer);
    expect(audio.length).toBeGreaterThan(1000);
    expect(audio.subarray(0, 4).toString('ascii')).toBe('RIFF');
  }, 120000);

  it('rejects empty text instead of synthesizing silence', async () => {
    const res = await axios.post(
      `${BASE_URL}/synthesize`,
      { text: '   ' },
      { headers: { 'Content-Type': 'application/json' }, timeout: 30000, validateStatus: () => true },
    );
    expect(res.status).toBe(400);
  }, 60000);
});
