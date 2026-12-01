const { test, expect } = require('@playwright/test');

test('authenticated user can publish a new post and see it on /posts', async ({ page }) => {
  await page.goto('/login');
  await page.fill('input[name="username"]', 'alice');
  await page.fill('input[name="password"]', 'password');
  await page.getByRole('button', { name: 'Log In' }).click();

  await page.goto('/posts/new');
  await page.fill('input[name="title"]', 'Playwright Automated Post');
  await page.fill('input[name="tags"]', 'testing,security');
  await page.fill('textarea[name="content"]', 'Verified end-to-end post publishing flow.');
  await page.getByRole('button', { name: 'Publish' }).click();

  await expect(page.locator('h1')).toHaveText('Playwright Automated Post');
  await page.goto('/posts');
  await expect(page.locator('main')).toContainText('Playwright Automated Post');
});

test('reflected XSS payload in search query is HTML-escaped without alert', async ({ page }) => {
  let dialogTriggered = false;
  page.on('dialog', async (dialog) => {
    dialogTriggered = true;
    await dialog.dismiss();
  });

  await page.goto('/posts?q=%3Cscript%3Ealert(1)%3C/script%3E');
  expect(dialogTriggered).toBe(false);
  await expect(page.locator('main')).toContainText('Search results for: <script>alert(1)</script>');
});