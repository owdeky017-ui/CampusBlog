const { test, expect } = require('@playwright/test');

test('normal user is blocked (403) from /admin and from editing another user post', async ({ page }) => {
  await page.goto('/login');
  await page.fill('input[name="username"]', 'alice');
  await page.fill('input[name="password"]', 'password');
  await page.getByRole('button', { name: 'Log In' }).click();

  const adminRes = await page.goto('/admin');
  expect(adminRes.status()).toBe(403);
  await expect(page.locator('h1')).toHaveText('Forbidden');

  const editRes = await page.goto('/posts/1/edit');
  expect(editRes.status()).toBe(403);
  await expect(page.locator('.error')).toContainText('You can only edit your own posts.');
});

test('DOM-based XSS payload on /profile renders safely and password is hidden', async ({ page }) => {
  let dialogTriggered = false;
  page.on('dialog', async (dialog) => {
    dialogTriggered = true;
    await dialog.dismiss();
  });

  await page.goto('/login');
  await page.fill('input[name="username"]', 'alice');
  await page.fill('input[name="password"]', 'password');
  await page.getByRole('button', { name: 'Log In' }).click();

  await page.goto('/profile#<img src=x onerror=alert(1)>');
  expect(dialogTriggered).toBe(false);
  await expect(page.locator('#tab-content')).toHaveText('Showing: <img src=x onerror=alert(1)>');
  await expect(page.locator('main')).not.toContainText('Password:');
  await expect(page.locator('main')).toContainText('Export My Personal Data (JSON)');
});

test('admin can access /admin dashboard with audit logs and no plaintext password column', async ({ page }) => {
  await page.goto('/login');
  await page.fill('input[name="username"]', 'admin');
  await page.fill('input[name="password"]', 'admin123');
  await page.getByRole('button', { name: 'Log In' }).click();

  const res = await page.goto('/admin');
  expect(res.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('Admin Dashboard');
  await expect(page.locator('main')).toContainText('Security Audit Log');
  await expect(page.locator('main')).not.toContainText('Password (Plaintext)');
});