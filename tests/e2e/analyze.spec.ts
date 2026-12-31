import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const WORKER = '**/analysis.worker*.js';
const field = (page: Page) => page.getByRole('textbox', { name: 'Paste an agreement' });
const check = (page: Page) => page.getByRole('button', { name: 'Check agreement' });

/** Sets the text in one step, like a paste. Playwright's fill() is very slow on long text. */
async function insert(page: Page, text: string) {
  await field(page).evaluate((element, value) => {
    // React tracks assignments to .value, so call the browser's own setter.
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(
      element,
      value,
    );
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }, text);
}

async function analyze(page: Page, text: string) {
  await insert(page, text);
  await check(page).click();
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeFocused();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

for (const theme of ['light', 'dark'] as const) {
  test(`shows an accessible report in the ${theme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.reload();
    await page.getByRole('button', { name: 'Use an invented example' }).click();
    await check(page).click();
    await expect(page.getByRole('heading', { name: 'Terms to look at' })).toBeFocused();
    await expect(page.getByRole('article')).toHaveCount(9);

    const licence = page.getByRole('article', { name: 'Wide licence to use your content' });
    await expect(licence.locator('.severity')).toHaveText('High');
    await expect(licence.locator('blockquote')).toHaveText(
      'You grant us a perpetual, irrevocable licence to use your content in advertising and to train AI models.',
    );
    for (const summary of await page.locator('summary').all()) await summary.click();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });
}

test('never shows an overall score', async ({ page }) => {
  await analyze(page, 'We may close your account at any time.');
  await expect(page.getByRole('main')).not.toContainText(/score|out of 10|\d%|safe to sign/i);
});

test('explains that finding nothing is not proof of safety', async ({ page }) => {
  await analyze(page, 'Thank you for visiting our office. We are open from nine to five.');
  await expect(page.getByRole('heading', { name: 'No listed terms found' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('doesn’t mean the agreement is safe');
  await expect(page.locator('.warning')).toHaveCount(0);
});

test('warns when the text is not in English', async ({ page }) => {
  await analyze(page, 'Wir können Ihr Konto jederzeit ohne Vorankündigung schließen.');
  await expect(page.locator('.warning')).toContainText('doesn’t look like English');
});

test('explains input it cannot check and returns to the field', async ({ page }) => {
  await check(page).click();
  await expect(page.getByRole('alert')).toContainText('Paste some agreement text first');
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveAttribute('aria-invalid', 'true');

  await field(page).fill('https://example.com/terms');
  await expect(page.getByRole('alert')).toBeEmpty();
  await check(page).click();
  await expect(page.getByRole('alert')).toContainText('This is a link');

  await insert(page, 'a'.repeat(500_001));
  await check(page).click();
  await expect(page.getByRole('alert')).toContainText('500,000 characters');
});

test('explains that a dropped file cannot be read', async ({ page }) => {
  const data = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['x'], 'terms.pdf', { type: 'application/pdf' }));
    return transfer;
  });
  await field(page).dispatchEvent('drop', { dataTransfer: data });
  await expect(page.getByRole('alert')).toContainText('Files can’t be read yet');
});

test('shows document text as text, not as HTML', async ({ page }) => {
  let dialogs = 0;
  page.on('dialog', (dialog) => {
    dialogs += 1;
    void dialog.dismiss();
  });
  const attack =
    'We may close your account <img src=x onerror="alert(1)"><script>alert(2)</script>.';
  await analyze(page, attack);
  await expect(page.locator('blockquote')).toHaveText(attack);
  await expect(page.locator('main img, main script')).toHaveCount(0);
  expect(dialogs).toBe(0);
});

test('can be cancelled without losing the text', async ({ page }) => {
  await page.route(WORKER, () => {
    // Never answered, so the check stays in progress.
  });
  await field(page).fill('We may close your account.');
  await check(page).click();
  await expect(page.getByRole('status')).toHaveText('Checking the agreement');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(check(page)).toBeVisible();
  await expect(field(page)).toHaveValue('We may close your account.');
});

test('recovers when the analysis fails', async ({ page }) => {
  await page.route(WORKER, (route) => route.abort());
  await field(page).fill('We may close your account.');
  await check(page).click();
  await expect(page.getByRole('alert')).toContainText('Your text is still here');
  await page.unroute(WORKER);
  await check(page).click();
  await expect(page.getByRole('article')).toHaveCount(1);
});

test('keeps or clears the text when going back', async ({ page }) => {
  await analyze(page, 'We may close your account.');
  await page.getByRole('button', { name: 'Edit this text' }).click();
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue('We may close your account.');
  await check(page).click();
  await page.getByRole('button', { name: 'Check another agreement' }).click();
  await expect(field(page)).toHaveValue('');
});

test('does not store the text or contact other sites', async ({ page, baseURL }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    requests.push(`${request.method()} ${new URL(request.url()).origin}`);
  });
  await analyze(page, 'We may close your account.');
  expect([...new Set(requests)]).toEqual([`GET ${baseURL ?? ''}`]);
  expect(
    await page.evaluate(async () => [
      localStorage.length,
      sessionStorage.length,
      (await indexedDB.databases()).length,
      location.search + location.hash,
    ]),
  ).toEqual([0, 0, 0, '']);
});

test('handles the largest allowed text on a 320px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const line = `We may close your account at any time. ${'x'.repeat(200)}\n\n`;
  await analyze(page, line.repeat(Math.floor(500_000 / line.length)));
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.getByText(/^Show \d+ related clauses$/).click();
  await expect(page.locator('.related > li')).toHaveCount(20);
  await page.getByRole('button', { name: /^Show more/ }).click();
  await expect(page.locator('.related > li')).toHaveCount(40);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
