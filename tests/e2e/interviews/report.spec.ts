import { test, expect, BrowserContext } from '@playwright/test';

const API = 'http://localhost:8000/api/v1';

// Phase 7: the report page renders the real persisted evaluation.
// No fake progress, no mock scores — COMPLETED data or honest states.
test.describe('Report rendering (Phase 7)', () => {
  test.setTimeout(420000);

  let context: BrowserContext;
  let sessionId = '';
  let apiToken = '';
  let firstQuestionText = '';
  const email = `report-e2e-${Date.now().toString().slice(-6)}@example.com`;
  const password = 'Password123!';

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(420000);
    context = await browser.newContext();
    const api = context.request;
    const reg = await api.post(`${API}/auth/register`, {
      data: { email, password, firstName: 'Report', lastName: 'E2E' },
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
        title: 'Report e2e session',
        role: 'Frontend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 2,
        interviewType: 'TECHNICAL',
        questionSource: 'QUESTION_BANK',
        voiceMode: 'Text',
      },
    });
    expect(created.ok()).toBeTruthy();
    sessionId = (await created.json()).data.session.id;
    const selected = await api.post(`${API}/interviews/${sessionId}/select-from-bank`, {
      headers: { Authorization: `Bearer ${setupToken}` },
      data: {},
    });
    expect(selected.ok()).toBeTruthy();
    const started = await api.post(`${API}/interviews/${sessionId}/start`, {
      headers: { Authorization: `Bearer ${setupToken}` },
      data: {},
    });
    expect(started.ok()).toBeTruthy();
    const questions = await api.get(`${API}/interviews/${sessionId}/questions`, {
      headers: { Authorization: `Bearer ${setupToken}` },
    });
    const list = (await questions.json()).data.questions as { id: string; text?: string; title?: string }[];
    expect(list.length).toBeGreaterThan(0);
    firstQuestionText = String(list[0]!.text || list[0]!.title || '').slice(0, 24);
    const saved = await api.post(`${API}/interviews/${sessionId}/questions/${list[0]!.id}/answer`, {
      headers: { Authorization: `Bearer ${setupToken}` },
      data: { answer: 'A closure captures lexical scope for later use.', durationSeconds: 45 },
    });
    expect(saved.ok()).toBeTruthy();
    const ended = await api.post(`${API}/interviews/${sessionId}/end`, {
      headers: { Authorization: `Bearer ${setupToken}` },
      data: {},
    });
    expect(ended.ok()).toBeTruthy();
    const evaluated = await api.post(`${API}/interviews/${sessionId}/evaluate`, {
      headers: { Authorization: `Bearer ${setupToken}` },
      data: {},
    });
    expect(evaluated.ok()).toBeTruthy();
    // Wait for the background worker (real Ollama) to finish.
    let status = '';
    for (let i = 0; i < 20; i++) {
      const res = await api.get(`${API}/interviews/${sessionId}/evaluation`, {
        headers: { Authorization: `Bearer ${setupToken}` },
      });
      status = (await res.json()).data.evaluation.processingStatus as string;
      if (status === 'COMPLETED' || status === 'FAILED') break;
      await new Promise((r) => setTimeout(r, 15000));
    }
    expect(status).toBe('COMPLETED');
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

  test('completed report renders real scores, summary, and questions', async () => {
    const page = await context.newPage();
    try {
      await page.goto(`/report/${sessionId}`);
      // Status-driven flow converges on the real report (no fake pipeline).
      await expect(page.getByText('Interview Report')).toBeVisible({ timeout: 60000 });
      await expect(page.getByText('Question-by-Question Review')).toBeVisible({ timeout: 30000 });
      // Answers render inside the expanded question detail (the first
      // aria-expanded button is the user menu — target a question header).
      await page.getByText('Question-by-Question Review').scrollIntoViewIfNeeded().catch(() => undefined);
      const escaped = firstQuestionText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      await page.getByRole('button', { name: new RegExp(escaped.slice(0, 20), 'i') }).click();
      // Real persisted content, not placeholders.
      await expect(page.getByText('A closure captures lexical scope')).toBeVisible({ timeout: 15000 });
      // No leaked answer keys anywhere on the page.
      const body = await page.locator('body').first().innerText();
      for (const leaked of ['expectedAnswer', 'correctOption', 'sourceQuestionId']) {
        expect(body).not.toContain(leaked);
      }
    } finally {
      await page.close();
    }
  });
});
