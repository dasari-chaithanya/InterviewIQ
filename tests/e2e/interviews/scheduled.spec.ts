import { test, expect, BrowserContext } from '@playwright/test';

const API = 'http://localhost:8000/api/v1';

// Phase 6: real browser verification of the scheduled waiting room.
// Backend remains the authority; the UI must reflect true lifecycle state.
test.describe('Scheduled interview waiting room (Phase 6)', () => {
  test.setTimeout(180000);

  let context: BrowserContext;
  let sessionId = '';
  let apiToken = '';
  const email = `sched-e2e-${Date.now().toString().slice(-6)}@example.com`;
  const password = 'Password123!';

  function futureLocal(minutesAhead: number): string {
    const d = new Date(Date.now() + minutesAhead * 60000);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext();
    const api = context.request;
    const reg = await api.post(`${API}/auth/register`, {
      data: { email, password, firstName: 'Sched', lastName: 'E2E' },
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
        title: 'Sched e2e session',
        role: 'Frontend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 3,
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
        const { request } = await import('@playwright/test');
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

  test('waiting room blocks early start and shows scheduled time', async () => {
    const api = context.request;
    const scheduled = await api.post(`${API}/interviews/${sessionId}/schedule`, {
      headers: { Authorization: `Bearer ${apiToken}` },
      data: { scheduledAtLocal: futureLocal(120), timeZone: 'UTC' },
    });
    expect(scheduled.ok()).toBeTruthy();

    const page = await context.newPage();
    try {
      await page.goto(`/interview/${sessionId}`);
      await expect(page.getByText('Scheduled Interview')).toBeVisible({ timeout: 30000 });
      const startButton = page.getByRole('button', { name: /not due yet|start now/i });
      await expect(startButton).toBeVisible({ timeout: 15000 });
      await expect(startButton).toBeDisabled();
      // Clicking anyway must not enter the workspace (backend authority).
      await startButton.click({ force: true }).catch(() => undefined);
      await expect(page.getByText('Scheduled Interview')).toBeVisible({ timeout: 15000 });
    } finally {
      await page.close();
    }
  });

  test('reschedule dialog updates the waiting room', async () => {
    const page = await context.newPage();
    try {
      await page.goto(`/interview/${sessionId}`);
      await expect(page.getByText('Scheduled Interview')).toBeVisible({ timeout: 30000 });
      await page.getByRole('button', { name: /reschedule/i }).click();
      await expect(page.getByText(/choose a future date/i)).toBeVisible({ timeout: 10000 });
      const input = page.locator('input[type="datetime-local"]');
      await input.fill(futureLocal(180));
      await page.getByRole('button', { name: /confirm reschedule/i }).click();
      await expect(page.getByText('Scheduled Interview')).toBeVisible({ timeout: 15000 });
    } finally {
      await page.close();
    }
  });

  test('start works once due without rescheduling', async () => {
    // NOTE: futureLocal() uses the machine wall clock (IST here), so the
    // zone sent must match the wall clock or the instant lands hours away.
    const ZONE = 'Asia/Kolkata';
    const api = context.request;
    const scheduled = await api.post(`${API}/interviews/${sessionId}/schedule`, {
      headers: { Authorization: `Bearer ${apiToken}` },
      data: { scheduledAtLocal: futureLocal(1), timeZone: ZONE },
    });
    // Already SCHEDULED from prior tests: API treats repeat POST as reschedule-safe 400;
    // PATCH is the reschedule path — either way the session ends up SCHEDULED soon.
    if (!scheduled.ok()) {
      const resched = await api.patch(`${API}/interviews/${sessionId}/schedule`, {
        headers: { Authorization: `Bearer ${apiToken}` },
        data: { scheduledAtLocal: futureLocal(1), timeZone: ZONE },
      });
      expect(resched.ok()).toBeTruthy();
    }
    const page = await context.newPage();
    try {
      await page.goto(`/interview/${sessionId}`);
      await expect(page.getByText('Scheduled Interview')).toBeVisible({ timeout: 30000 });
      await expect(page.getByRole('button', { name: /start now/i })).toBeVisible({ timeout: 90000 });
      await page.getByRole('button', { name: /start now/i }).click();
      // Workspace mounted: voice panel or question content appears.
      await expect(page.getByText(/question 1 of|start speaking/i).first()).toBeVisible({ timeout: 30000 });
    } finally {
      await page.close();
    }
  });
});
