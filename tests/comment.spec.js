const { test, expect } = require('@playwright/test');

test('stored XSS script in comment renders as plain text without executing', async ({ page }) => {
  let dialogTriggered = false;
  page.on('dialog', async (dialog) => {
    dialogTriggered = true;
    await dialog.dismiss();
  });

  await page.goto('/login');
  await page.fill('input[name="username"]', 'alice');
  await page.fill('input[name="password"]', 'password');
  await page.getByRole('button', { name: 'Log In' }).click();

  await page.goto('/posts/1');
  await page.fill('textarea[name="content"]', "<script>alert('Stored XSS!')</script>");
  await page.getByRole('button', { name: 'Post Comment' }).click();

  expect(dialogTriggered).toBe(false);
  await expect(page.locator('.comment-body').last()).toHaveText("<script>alert('Stored XSS!')</script>");
});