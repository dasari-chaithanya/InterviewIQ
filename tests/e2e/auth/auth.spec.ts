import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  const testUser = {
    email: `test-${Date.now()}@example.com`,
    password: 'Password123!',
    firstName: 'Test',
    lastName: 'User'
  };

  test('should register a new user successfully', async ({ page }) => {
    await page.goto('/register');
    await page.fill('input[name="firstName"]', testUser.firstName);
    await page.fill('input[name="lastName"]', testUser.lastName);
    await page.fill('input[name="email"]', testUser.email);
    await page.fill('input[name="password"]', testUser.password);
    await page.click('button[type="submit"]');

    // Should redirect to dashboard
    await expect(page).toHaveURL(/.*\/dashboard/);
    await expect(page.locator('text=Welcome')).toBeVisible();
  });

  test('should login an existing user', async ({ page }) => {
    // Note: Depends on previous test or a seeded user. 
    // In a real e2e we might use a predefined test user.
    await page.goto('/login');
    await page.fill('input[name="email"]', 'john@example.com'); // assuming seeded
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/.*\/dashboard/);
  });

  test('should logout successfully', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'john@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/dashboard/);

    // Click profile menu
    await page.click('[aria-label="User menu"]'); // Adjust selector as needed based on UI
    await page.click('text=Log out');

    await expect(page).toHaveURL(/.*\/login/);
  });
});
