import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const html = 'html';

for (const theme of ['light', 'dark'] as const) {
  test(`follows the system ${theme} theme with no accessibility violations`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/');
    await expect(page.locator(html)).toHaveAttribute('data-theme', theme);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('What’s the Catch?');
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });
}

test('theme switch works by keyboard and survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const toggle = page.getByRole('switch', { name: 'Dark mode' });
  await expect(toggle).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(toggle).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(26, 26, 46)');
  await page.reload();
  await expect(toggle).toBeChecked();
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['darkMode']);
});

test('works when browser storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await page.goto('/');
  await page.getByRole('switch').check();
  await expect(page.locator(html)).toHaveAttribute('data-theme', 'dark');
});

test('fits a 320px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await expect(page.getByRole('main')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('loads without errors or requests to other sites', async ({ page, baseURL }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== baseURL) problems.push(request.url());
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  expect(problems).toEqual([]);
});
