const { test, expect } = require('@playwright/test');

test('valid credentials log in successfully and hide Admin link for normal users', async ({ page }) => {
  await page.goto('/login');
  await page.fill('input[name="username"]', 'alice');
  await page.fill('input[name="password"]', 'password');
  await page.getByRole('button', { name: 'Log In' }).click();

  await expect(page).toHaveURL('/posts');
  await expect(page.locator('.user-badge')).toContainText('Hi, alice (user)');
  await expect(page.locator('nav a[href="/admin"]')).toHaveCount(0);
});

test('SQL injection login bypass payload is rejected', async ({ page }) => {
  await page.goto('/login');
  await page.fill('input[name="username"]', "' OR '1'='1' --");
  await page.fill('input[name="password"]', 'wrong');
  await page.getByRole('button', { name: 'Log In' }).click();

  await expect(page).toHaveURL('/login');
  await expect(page.locator('.error')).toContainText('Invalid username or password.');
});

test('POST /login without CSRF token returns 403 Forbidden', async ({ request }) => {
  const response = await request.post('/login', {
    form: { username: 'alice', password: 'password' }
  });
  expect(response.status()).toBe(403);
  expect(await response.text()).toContain('Invalid or missing security token');
});