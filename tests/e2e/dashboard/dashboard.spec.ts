import { test, expect } from '@playwright/test';

test.describe('Dashboard & Analytics', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'john@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/dashboard/);
  });

  test('should load dashboard summary and stats', async ({ page }) => {
    await expect(page.locator('text=Welcome')).toBeVisible();
    await expect(page.locator('text=Current Streak')).toBeVisible();
  });

  test('should view analytics report', async ({ page }) => {
    await page.goto('/report');
    await expect(page).toHaveURL(/.*\/report/);
    await expect(page.locator('text=Performance Trend')).toBeVisible();
  });
});
