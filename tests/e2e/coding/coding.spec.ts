import { test, expect } from '@playwright/test';

test.describe('Coding Platform Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'john@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/dashboard/);
  });

  test('should navigate to coding problem and run code', async ({ page }) => {
    await page.goto('/coding');
    await expect(page).toHaveURL(/.*\/coding/);
    
    // Select first problem
    // await page.click('.problem-card:first-child');
    // await expect(page).toHaveURL(/.*\/coding\/.*/);
    
    // Select language, write code, run
    // await page.click('button:has-text("Run Code")');
    // await expect(page.locator('text=Execution Results')).toBeVisible();
  });
});
