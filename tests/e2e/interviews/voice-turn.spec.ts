import { test, expect, request, Page, BrowserContext } from '@playwright/test';

const API = 'http://localhost:8000/api/v1';

// Single shared authenticated context for the whole file: one UI login in
// total (loginLimiter is 10/15min) and no refresh-rotation races from
// storage-state reuse across tests.

const SUCCESS_TURN = {
  status: 'success',
  data: {
    turnId: '00000000-0000-4000-8000-000000000001',
    replay: false,
    questionId: 'q1',
    questionOrder: 1,
    transcript: 'Closures capture their lexical scope for later use.',
    responseText: 'Nice explanation. Let us move on when ready.',
    action: 'CONTINUE',
    nextQuestionId: null,
  },
};

// Phase 3D: backend turn with local Piper server audio attached.
const TINY_WAV_BASE64 =
  'UklGRsQAAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const SUCCESS_TURN_WITH_AUDIO = {
  status: 'success',
  data: {
    ...SUCCESS_TURN.data,
    audio: { mimeType: 'audio/wav', base64: TINY_WAV_BASE64, voice: 'en_US-lessac-medium' },
    tts: { available: true, code: null, message: null },
  },
};
const SUCCESS_TURN_TTS_DOWN = {
  status: 'success',
  data: {
    ...SUCCESS_TURN.data,
    audio: null,
    tts: { available: false, code: 'TTS_UNAVAILABLE', message: 'sidecar down' },
  },
};

/** Deterministic HTMLAudioElement stub: records play() calls, ends instantly. */
const SERVER_AUDIO_STUB = `
  window.__playedAudio = [];
  const proto = window.HTMLAudioElement.prototype;
  const realPlay = proto.play;
  proto.play = function () {
    window.__playedAudio.push(this.src || this.currentSrc || '');
    const el = this;
    setTimeout(() => el.dispatchEvent(new Event('ended')), 5);
    return Promise.resolve();
  };
`;

function fakesScript(opts: {
  audioBytes?: number[];
  emitEmpty?: boolean;
  denyMic?: boolean;
  noRecorder?: boolean;
  noSpeech?: boolean;
}): string {
  return `
    ${opts.noRecorder ? `
    try { delete window.MediaRecorder; } catch (e) {}
    try { delete globalThis.MediaRecorder; } catch (e) {}
    try {
      if (typeof window.MediaRecorder === 'function') {
        Object.defineProperty(window, 'MediaRecorder', { value: undefined, configurable: true, writable: true });
      }
    } catch (e) {}
    ` : `
    window.__audioBytes = new Uint8Array(${JSON.stringify(opts.audioBytes ?? [1, 2, 3, 4, 5, 6])});
    window.__emitEmpty = ${opts.emitEmpty ? 'true' : 'false'};
    class FakeMediaRecorder {
      static isTypeSupported() { return true; }
      constructor(stream, opts) {
        this.stream = stream;
        this.mimeType = (opts && opts.mimeType) || 'audio/webm';
        this.state = 'inactive';
        this.ondataavailable = null;
        this.onstop = null;
      }
      start() { this.state = 'recording'; }
      stop() {
        this.state = 'inactive';
        const bytes = window.__emitEmpty ? new Uint8Array([]) : window.__audioBytes;
        if (this.ondataavailable) this.ondataavailable({ data: new Blob([bytes], { type: this.mimeType }) });
        if (this.onstop) this.onstop();
      }
    }
    window.MediaRecorder = FakeMediaRecorder;
    globalThis.MediaRecorder = FakeMediaRecorder;
    `}
    ${opts.denyMic ? `
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: async () => { throw new DOMException('denied', 'NotAllowedError'); } },
      configurable: true,
    });
    ` : `
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
      configurable: true,
    });
    `}
    ${opts.noSpeech ? `
    try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true, writable: true }); } catch (e) {}
    try { Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { value: undefined, configurable: true, writable: true }); } catch (e) {}
    ` : `
    window.__spoken = [];
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 5); },
        cancel() {},
        getVoices() { return [{ name: 'Test', lang: 'en-US' }]; },
        pending: false,
        speaking: false,
      },
      configurable: true,
      writable: true,
    });
    globalThis.SpeechSynthesisUtterance = function (t) { this.text = t; };
    `}
  `;
}

test.describe('Voice interview turn (Phase 3C)', () => {
  // Cold dev-server compiles + runtime init + artificial delays exceed the
  // 30s default under load; the flow itself is fast in production builds.
  test.setTimeout(120000);

  let context: BrowserContext;
  let sessionId = '';
  let apiToken = '';
  const email = `voice-e2e-${Date.now().toString().slice(-6)}@example.com`;
  const password = 'Password123!';

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext();
    // context.request shares the cookie jar with every page in this context,
    // so one API login authenticates the whole file with zero UI logins.
    const api = context.request;
    const reg = await api.post(`${API}/auth/register`, {
      data: { email, password, firstName: 'Voice', lastName: 'E2E' },
    });
    expect(reg.ok()).toBeTruthy();
    const setupToken = (await reg.json()).data.accessToken;
    apiToken = setupToken;
    await api.patch(`${API}/auth/onboarding`, {
      headers: { Authorization: `Bearer ${setupToken}` },
      data: { onboardingStep: 4, hasCompletedOnboarding: true },
    });
    const created = await api.post(`${API}/interviews`, {
      headers: { Authorization: `Bearer ${setupToken}` },
      data: {
        title: 'Voice e2e session',
        role: 'Frontend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 5,
        interviewType: 'TECHNICAL',
        questionSource: 'QUESTION_BANK',
        voiceMode: 'Voice',
      },
    });
    expect(created.ok()).toBeTruthy();
    sessionId = (await created.json()).data.session.id;
    const selected = await api.post(`${API}/interviews/${sessionId}/select-from-bank`, {
      headers: { Authorization: `Bearer ${setupToken}` },
      data: {},
    });
    expect(selected.ok()).toBeTruthy();
    const webLogin = await api.post(`${API}/auth/login`, { data: { email, password } });
    expect(webLogin.ok()).toBeTruthy();
  });

  test.afterAll(async () => {
    try {
      if (apiToken && sessionId) {
        const ctx = await request.newContext();
        await ctx.delete(`${API}/interviews/${sessionId}`, {
          headers: { Authorization: `Bearer ${apiToken}` },
        });
        await ctx.dispose();
      }
    } catch {
      // Best-effort cleanup only.
    }
    await context.close().catch(() => undefined);
  });

  async function newVoicePage(fakes: string): Promise<Page> {
    const page = await context.newPage();
    await page.addInitScript(fakes);
    return page;
  }

  async function openRuntime(page: Page) {
    await page.goto(`/interview/${sessionId}`);
    await expect(page.getByRole('button', { name: /start speaking/i })).toBeVisible({ timeout: 30000 });
  }

  test('renders voice panel with start control', async () => {
    const page = await newVoicePage(fakesScript({}));
    try {
      await openRuntime(page);
      await expect(page.getByText('Voice Response')).toBeVisible({ timeout: 15000 });
      await expect(page.getByText('Ready when you are')).toBeVisible({ timeout: 15000 });
    } finally {
      await page.close();
    }
  });

  test('records, submits, and renders transcript + AI response', async () => {
    const turnIds: string[] = [];
    const page = await newVoicePage(fakesScript({}));
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        const buf = route.request().postDataBuffer()?.toString('utf8') || '';
        const m = buf.match(/name="turnId"\r\n\r\n([0-9a-f-]{36})/);
        if (m) turnIds.push(m[1]);
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(SUCCESS_TURN) });
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await expect(page.getByText('Listening')).toBeVisible({ timeout: 15000 });
      await page.getByRole('button', { name: /stop & submit/i }).click();
      await expect(page.getByText('Closures capture their lexical scope')).toBeVisible({ timeout: 15000 });
      await expect(page.getByText('Nice explanation.')).toBeVisible({ timeout: 15000 });
      expect(turnIds).toHaveLength(1);
    } finally {
      await page.close();
    }
  });

  test('retry reuses the same turnId', async () => {
    const turnIds: string[] = [];
    let calls = 0;
    const page = await newVoicePage(fakesScript({}));
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        calls += 1;
        const buf = route.request().postDataBuffer()?.toString('utf8') || '';
        const m = buf.match(/name="turnId"\r\n\r\n([0-9a-f-]{36})/);
        if (m) turnIds.push(m[1]);
        if (calls === 1) {
          await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'down', code: 'STT_UNAVAILABLE' }) });
        } else {
          await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(SUCCESS_TURN) });
        }
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await page.getByRole('button', { name: /stop & submit/i }).click();
      await expect(page.getByText(/unavailable/i).first()).toBeVisible({ timeout: 15000 });
      await page.getByRole('button', { name: /retry same turn/i }).click();
      await expect(page.getByText('Closures capture their lexical scope')).toBeVisible({ timeout: 15000 });
      expect(turnIds).toHaveLength(2);
      expect(turnIds[0]).toBe(turnIds[1]);
    } finally {
      await page.close();
    }
  });

  test('duplicate submit clicks send one request', async () => {
    let calls = 0;
    const page = await newVoicePage(fakesScript({}));
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        calls += 1;
        await new Promise((r) => setTimeout(r, 400));
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(SUCCESS_TURN) });
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await page.getByRole('button', { name: /stop & submit/i }).click();
      // Second click via DOM dispatch: by now the button is "Working…" and
      // disabled, so a real double-click is a no-op. A locator click here
      // would wait forever for text that no longer matches.
      await page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
          /stop/i.test(b.textContent || ''),
        );
        if (btn) (btn as HTMLButtonElement).click();
      });
      await expect(page.getByText('Closures capture their lexical scope')).toBeVisible({ timeout: 15000 });
      expect(calls).toBe(1);
    } finally {
      await page.close();
    }
  });

  test('processing state is visible during slow responses', async () => {
    const page = await newVoicePage(fakesScript({}));
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        await new Promise((r) => setTimeout(r, 1500));
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(SUCCESS_TURN) });
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await page.getByRole('button', { name: /stop & submit/i }).click();
      await expect(page.getByRole('button', { name: /working/i })).toBeVisible({ timeout: 10000 });
      await expect(page.getByText('Closures capture their lexical scope')).toBeVisible({ timeout: 15000 });
    } finally {
      await page.close();
    }
  });

  test('microphone denial shows an error', async () => {
    const page = await newVoicePage(fakesScript({ denyMic: true }));
    try {
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await expect(page.getByText(/denied/i).first()).toBeVisible({ timeout: 10000 });
    } finally {
      await page.close();
    }
  });

  test('unsupported browsers show an error', async () => {
    const page = await newVoicePage(fakesScript({ noRecorder: true }));
    try {
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await expect(page.getByText(/not supported/i).first()).toBeVisible({ timeout: 10000 });
    } finally {
      await page.close();
    }
  });

  test('empty recordings are rejected before upload', async () => {
    let calls = 0;
    const page = await newVoicePage(fakesScript({ emitEmpty: true }));
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        calls += 1;
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(SUCCESS_TURN) });
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await page.getByRole('button', { name: /stop & submit/i }).click();
      await expect(page.getByText(/empty/i).first()).toBeVisible({ timeout: 10000 });
      expect(calls).toBe(0);
    } finally {
      await page.close();
    }
  });

  async function expectVoiceError(page: Page, status: number, body: Record<string, unknown>, pattern: RegExp) {
    await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
      await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    });
    await openRuntime(page);
    await page.getByRole('button', { name: /start speaking/i }).click();
    await page.getByRole('button', { name: /stop & submit/i }).click();
    await expect(page.getByText(pattern).first()).toBeVisible({ timeout: 15000 });
  }

  test('backend 400 surfaces a clear error', async () => {
    const page = await newVoicePage(fakesScript({}));
    try {
      await expectVoiceError(page, 400, { status: 'error', message: 'bad', code: 'INVALID_SESSION_STATE' }, /not active/i);
    } finally {
      await page.close();
    }
  });

  test('backend 409 surfaces a clear error', async () => {
    const page = await newVoicePage(fakesScript({}));
    try {
      await expectVoiceError(page, 409, { status: 'error', message: 'conflict', code: 'SELECTION_CONFLICT' }, /conflict/i);
    } finally {
      await page.close();
    }
  });

  test('backend 413 surfaces a clear error', async () => {
    const page = await newVoicePage(fakesScript({}));
    try {
      await expectVoiceError(page, 413, { status: 'error', message: 'big', code: 'AUDIO_TOO_LARGE' }, /too large/i);
    } finally {
      await page.close();
    }
  });

  test('backend 503 surfaces a clear error', async () => {
    const page = await newVoicePage(fakesScript({}));
    try {
      await expectVoiceError(page, 503, { status: 'error', message: 'down', code: 'STT_UNAVAILABLE' }, /unavailable/i);
    } finally {
      await page.close();
    }
  });

  test('TTS speaks the response; text fallback when unavailable', async () => {
    const page = await newVoicePage(fakesScript({}));
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(SUCCESS_TURN) });
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await page.getByRole('button', { name: /stop & submit/i }).click();
      await expect(page.getByText('Nice explanation.')).toBeVisible({ timeout: 15000 });
      const spoken = await page.evaluate(() => (window as unknown as { __spoken?: string[] }).__spoken || []);
      expect(spoken.join(' ')).toContain('Nice explanation.');
    } finally {
      await page.close();
    }
  });

  test('text-only fallback when speech synthesis is missing', async () => {
    const page = await newVoicePage(fakesScript({ noSpeech: true }));
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(SUCCESS_TURN) });
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await page.getByRole('button', { name: /stop & submit/i }).click();
      await expect(page.getByText('Nice explanation.')).toBeVisible({ timeout: 15000 });
      await expect(page.getByText(/audio playback unavailable/i)).toBeVisible({ timeout: 15000 });
    } finally {
      await page.close();
    }
  });

  test('END action shows final message without auto-finishing', async () => {
    const endTurn = { ...SUCCESS_TURN, data: { ...SUCCESS_TURN.data, action: 'END' } };
    const page = await newVoicePage(fakesScript({}));
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(endTurn) });
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await page.getByRole('button', { name: /stop & submit/i }).click();
      await expect(page.getByText(/wrapping up/i)).toBeVisible({ timeout: 15000 });
      await expect(page).not.toHaveURL(/.*\/report/);
    } finally {
      await page.close();
    }
  });

  test('response renders no protected bank internals', async () => {
    const page = await newVoicePage(fakesScript({}));
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(SUCCESS_TURN) });
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await page.getByRole('button', { name: /stop & submit/i }).click();
      await expect(page.getByText('Nice explanation.')).toBeVisible({ timeout: 15000 });
      const body = await page.locator('main').first().innerText();
      for (const leaked of ['expectedAnswer', 'rubric', 'correctOption', 'createdById']) {
        expect(body).not.toContain(leaked);
      }
    } finally {
      await page.close();
    }
  });

  test('refresh does not resubmit a turn', async () => {
    let calls = 0;
    const page = await newVoicePage(fakesScript({}));
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        calls += 1;
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(SUCCESS_TURN) });
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await page.getByRole('button', { name: /stop & submit/i }).click();
      await expect(page.getByText('Nice explanation.')).toBeVisible({ timeout: 15000 });
      expect(calls).toBe(1);
      await page.reload();
      await expect(page.getByRole('button', { name: /start speaking/i })).toBeVisible({ timeout: 30000 });
      expect(calls).toBe(1);
    } finally {
      await page.close();
    }
  });

  test('Phase 3D: server audio auto-plays once with text visible', async () => {
    const page = await newVoicePage(fakesScript({}) + SERVER_AUDIO_STUB);
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(SUCCESS_TURN_WITH_AUDIO) });
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await page.getByRole('button', { name: /stop & submit/i }).click();
      await expect(page.getByText('Nice explanation.')).toBeVisible({ timeout: 15000 });
      await expect(page.getByRole('button', { name: /replay response/i })).toBeVisible({ timeout: 15000 });
      const played = await page.evaluate(() => (window as unknown as { __playedAudio?: string[] }).__playedAudio || []);
      expect(played).toHaveLength(1);
      expect(played[0]).toContain('data:audio/wav;base64,');
    } finally {
      await page.close();
    }
  });

  test('Phase 3D: same-turn retry does not duplicate server playback', async () => {
    let calls = 0;
    const page = await newVoicePage(fakesScript({}) + SERVER_AUDIO_STUB);
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        calls += 1;
        if (calls === 1) {
          await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'down', code: 'STT_UNAVAILABLE' }) });
        } else {
          await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(SUCCESS_TURN_WITH_AUDIO) });
        }
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await page.getByRole('button', { name: /stop & submit/i }).click();
      await expect(page.getByText(/unavailable/i).first()).toBeVisible({ timeout: 15000 });
      await page.getByRole('button', { name: /retry same turn/i }).click();
      await expect(page.getByText('Nice explanation.')).toBeVisible({ timeout: 15000 });
      const played = await page.evaluate(() => (window as unknown as { __playedAudio?: string[] }).__playedAudio || []);
      expect(calls).toBe(2);
      expect(played).toHaveLength(1);
    } finally {
      await page.close();
    }
  });

  test('Phase 3D: unavailable server TTS falls back to browser speech + text', async () => {
    const page = await newVoicePage(fakesScript({}) + SERVER_AUDIO_STUB);
    try {
      await page.route('**/api/v1/interviews/*/voice/turn', async (route) => {
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(SUCCESS_TURN_TTS_DOWN) });
      });
      await openRuntime(page);
      await page.getByRole('button', { name: /start speaking/i }).click();
      await page.getByRole('button', { name: /stop & submit/i }).click();
      await expect(page.getByText('Nice explanation.')).toBeVisible({ timeout: 15000 });
      const played = await page.evaluate(() => (window as unknown as { __playedAudio?: string[] }).__playedAudio || []);
      expect(played).toHaveLength(0);
      const spoken = await page.evaluate(() => (window as unknown as { __spoken?: string[] }).__spoken || []);
      expect(spoken.join(' ')).toContain('Nice explanation.');
    } finally {
      await page.close();
    }
  });
});
