import { test, expect, request } from '@playwright/test';

const API = 'http://localhost:8000/api/v1';
const stamp = Date.now().toString().slice(-6);
const email = `qb5d-e2e-${stamp}@example.com`;
const password = 'Password123!';

/**
 * QB-5D browser proof (real backend + real DB + real runtime UI):
 * bank-backed session renders, answers, navigates, persists across reload.
 */
test.describe('Question Bank runtime (QB-5D)', () => {
  let sessionId = '';

  test.beforeAll(async ({ browser }) => {
    const ctx = await request.newContext();
    const reg = await ctx.post(`${API}/auth/register`, {
      data: { email, password, firstName: 'Bank', lastName: 'E2E' },
    });
    expect(reg.ok()).toBeTruthy();
    const regBody = await reg.json();
    const setupToken = regBody.data.accessToken;
    // Satisfy the route guard (incomplete onboarding redirects runtime pages).
    await ctx.patch(`${API}/auth/onboarding`, {
      headers: { Authorization: `Bearer ${setupToken}` },
      data: { onboardingStep: 4, hasCompletedOnboarding: true },
    });
    const created = await ctx.post(`${API}/interviews`, {
      headers: { Authorization: `Bearer ${setupToken}` },
      data: {
        title: `QB5D e2e ${stamp}`,
        role: 'Frontend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 5,
        interviewType: 'TECHNICAL',
        questionSource: 'QUESTION_BANK',
      },
    });
    expect(created.ok()).toBeTruthy();
    sessionId = (await created.json()).data.session.id;
    const selected = await ctx.post(`${API}/interviews/${sessionId}/select-from-bank`, {
      headers: { Authorization: `Bearer ${setupToken}` },
      data: {},
    });
    expect(selected.ok()).toBeTruthy();
    await ctx.dispose();
  });

  test.afterAll(async ({ browser }) => {
    try {
      const ctx = await request.newContext();
      const login = await ctx.post(`${API}/auth/login`, { data: { email, password } });
      const body = await login.json().catch(() => null);
      const token = body?.data?.accessToken;
      if (token && sessionId) {
        await ctx.delete(`${API}/interviews/${sessionId}`, { headers: { Authorization: `Bearer ${token}` } });
      }
      await ctx.dispose();
    } catch {
      // Best-effort cleanup only; never fail the suite.
    }
  });

  test('bank questions render, answers persist across navigation and reload', async ({ page, request: api }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', password);
    await page.click('button[type="submit"]');
    // New users land on onboarding; existing users on dashboard. Either way
    // authentication succeeded once we leave /login.
    await expect(page).not.toHaveURL(/.*\/login/, { timeout: 20000 });

    await page.goto(`/interview/${sessionId}`);
    const answerBox = page.locator('textarea[placeholder*="Type your answer"]');
    await expect(answerBox.first()).toBeVisible({ timeout: 30000 });

    const firstQuestion = await page.locator('main').first().innerText();
    expect(firstQuestion.length).toBeGreaterThan(50);

    // Navigate to Q2 and back via UI (proves map + navigation on snapshots).
    await page.getByRole('button', { name: 'Next' }).first().click();
    await page.waitForTimeout(1500);
    const secondQuestion = await page.locator('main').first().innerText();
    expect(secondQuestion).not.toEqual(firstQuestion);
    await page.getByRole('button', { name: 'Previous' }).first().click();

    // Persist an answer through the real backend API, then prove the runtime
    // UI rehydrates it (answer association + refresh recovery rendering).
    // (Separate API login: the browser holds its token in memory only.)
    const loginRes = await api.post(`${API}/auth/login`, { data: { email, password } });
    expect(loginRes.ok()).toBeTruthy();
    const apiToken = ((await loginRes.json()) as { data: { accessToken: string } }).data.accessToken;
    const headers = { Authorization: `Bearer ${apiToken}` };
    const questionsRes = await api.get(`${API}/interviews/${sessionId}/questions`, { headers });
    const qid = ((await questionsRes.json()) as { data: { questions: { id: string }[] } }).data.questions[0].id;
    const saved = await api.post(`${API}/interviews/${sessionId}/questions/${qid}/answer`, {
      headers,
      data: { answer: 'A closure captures its lexical scope for later use.', answerFormat: 'TEXT', durationSeconds: 30 },
    });
    expect(saved.ok()).toBeTruthy();

    await page.reload();
    const rehydrated = page.locator('textarea[placeholder*="Type your answer"]').first();
    await expect(rehydrated).toBeVisible({ timeout: 30000 });
    // Return explicitly to the first question: guards against any
    // current-index drift across the reload boundary.
    const q1 = page.getByRole('button', { name: /question 1\b/i }).first();
    if ((await q1.count()) > 0) {
      await q1.click();
      await page.waitForTimeout(1000);
    }
    await expect(rehydrated).toHaveValue(/closure captures/, { timeout: 15000 });
  });
});


