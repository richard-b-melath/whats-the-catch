import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePdf } from './make-pdf.ts';

test('sends the security headers', async ({ page }) => {
  const headers = (await page.goto('/'))?.headers() ?? {};
  expect(headers['content-security-policy']).toContain("default-src 'none'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('no-referrer');
});

test('checks a PDF without breaking its own content rules', async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', ({ violatedDirective, blockedURI }) => {
      console.error(`Blocked: ${violatedDirective} ${blockedURI}`);
    });
  });
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Blocked:')) blocked.push(message.text());
  });
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'terms.pdf',
    mimeType: 'application/pdf',
    buffer: makePdf([['We may close your account at any time.']]),
  });
  await expect(page.getByRole('article')).toHaveCount(1);
  expect(blocked).toEqual([]);
});

test('blocks added scripts and requests to other sites', async ({ page }) => {
  let reached = false;
  await page.route('https://example.com/**', async (route) => {
    reached = true;
    await route.fulfill({ headers: { 'access-control-allow-origin': '*' }, body: 'ok' });
  });
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const script = document.createElement('script');
    script.textContent = 'document.title = "changed"';
    document.body.append(script);
    const request = await fetch('https://example.com/').then(
      () => 'sent',
      () => 'blocked',
    );
    return { request, title: document.title };
  });
  expect(result).toEqual({ request: 'blocked', title: 'What’s the Catch?' });
  expect(reached).toBe(false);
});

for (const theme of ['light', 'dark'] as const) {
  test(`shows an accessible privacy notice in the ${theme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/');
    await page.getByText('Privacy', { exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Your agreements' })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });
}

test('explains when the PDF reader cannot load', async ({ page }) => {
  await page.goto('/');
  await page.route('**/assets/pdf-*.js', (route) => route.abort());
  await page.locator('input[type=file]').setInputFiles({
    name: 'terms.pdf',
    mimeType: 'application/pdf',
    buffer: makePdf([['Some text']]),
  });
  await expect(page.getByRole('alert')).toContainText('PDF reader couldn’t load');
});
