import { test, expect } from '@playwright/test';

test.describe('Interview Platform Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'john@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/dashboard/);
  });

  test('should create and start an interview', async ({ page }) => {
    await page.click('text=Mock Interview');
    // Fill out interview config
    // await page.click('text=Start Interview');
    // await expect(page).toHaveURL(/.*\/interview\/runtime\/.*/);
    
    // Check if questions are generated and displayed
    // await expect(page.locator('text=Question 1')).toBeVisible();
  });
});
