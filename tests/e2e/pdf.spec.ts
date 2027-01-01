import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { makePdf } from './make-pdf.ts';

const TERMS = [
  ['1. Your account', 'We may close your account at any time without', 'notice.'],
  ['2. Payments', 'All payments are non-', 'refundable.'],
];

async function choose(page: Page, buffer: Buffer, name = 'terms.pdf') {
  await page
    .locator('input[type=file]')
    .setInputFiles({ name, mimeType: 'application/pdf', buffer });
}
const problem = (page: Page) => page.getByRole('alert');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('checks a PDF and shows page numbers, without contacting other sites', async ({
  page,
  baseURL,
}) => {
  const origins = new Set<string>();
  page.on('request', (request) => origins.add(new URL(request.url()).origin));
  await choose(page, makePdf(TERMS), 'My <b>terms</b>.pdf');
  await expect(page.getByRole('heading', { name: 'Terms to look at' })).toBeFocused();
  await expect(page.locator('.file')).toContainText('My <b>terms</b>.pdf, 2 pages');

  const closing = page.getByRole('article', { name: 'Can suspend or close your account' });
  await expect(closing.locator('blockquote')).toContainText(
    'We may close your account at any time without notice.',
  );
  await expect(closing.locator('.page')).toHaveText('Page 1');
  const refunds = page.getByRole('article', { name: 'Payments are not refunded' });
  await expect(refunds.locator('blockquote')).toContainText('All payments are non-refundable.');
  await expect(refunds.locator('.page')).toHaveText('Page 2');

  expect([...origins]).toEqual([baseURL]);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await page.getByRole('button', { name: 'Edit this text' }).click();
  await expect(page.getByRole('textbox')).toHaveValue(/All payments are non-refundable/);
});

test('opens the file chooser from the button', async ({ page }) => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a PDF' }).press('Enter');
  await (
    await chooser
  ).setFiles({
    name: 'terms.pdf',
    mimeType: 'application/pdf',
    buffer: makePdf(TERMS),
  });
  await expect(page.getByRole('article')).toHaveCount(2);
});

test('accepts a dropped PDF', async ({ page }) => {
  const data = await page.evaluateHandle(
    (bytes) => {
      const transfer = new DataTransfer();
      transfer.items.add(
        new File([new Uint8Array(bytes)], 'terms.pdf', { type: 'application/pdf' }),
      );
      return transfer;
    },
    [...makePdf(TERMS)],
  );
  await page.getByRole('textbox').dispatchEvent('drop', { dataTransfer: data });
  await expect(page.getByRole('article')).toHaveCount(2);
});

for (const [name, file, message] of [
  ['a file that is not a PDF', () => Buffer.from('Hello, this is a text file.'), 'isn’t a PDF'],
  ['a locked PDF', () => makePdf(TERMS, { locked: true }), 'needs a password'],
  ['a PDF without text', () => makePdf([[], []]), 'probably a scan'],
  ['a damaged PDF', () => Buffer.from('%PDF-1.4\nnothing useful here'), 'may be damaged'],
  [
    'a PDF with too many pages',
    () => makePdf(Array.from({ length: 201 }, () => ['Page of text'])),
    'more than 200 pages',
  ],
  [
    'a PDF with too much text',
    () =>
      makePdf(
        Array.from({ length: 180 }, () =>
          Array.from({ length: 44 }, () => 'Some words. '.repeat(6)),
        ),
      ),
    '500,000 characters',
  ],
  ['a PDF that is too big', () => Buffer.alloc(20 * 1024 * 1024 + 1, '%PDF-'), 'limit of 20 MB'],
] as const) {
  test(`explains ${name} and keeps pasted text`, async ({ page }) => {
    await page.getByRole('textbox').fill('My pasted text');
    await choose(page, file());
    // Reading a long PDF takes several seconds in WebKit when many tests run at once.
    await expect(problem(page)).toContainText(message, { timeout: 20_000 });
    await expect(page.getByRole('textbox')).toHaveValue('My pasted text');
    await expect(page.getByRole('button', { name: 'Check agreement' })).toBeVisible();
  });
}

test('warns about pages it could not read', async ({ page }) => {
  await choose(page, makePdf([TERMS[0] ?? [], [], TERMS[1] ?? [], []]));
  await expect(page.locator('.warning')).toContainText('Pages 2 and 4 had almost no text');
  const refunds = page.getByRole('article', { name: 'Payments are not refunded' });
  await expect(refunds.locator('.page')).toHaveText('Page 3');
});

test('does not run scripts inside a PDF or treat its text as HTML', async ({ page }) => {
  let dialogs = 0;
  page.on('dialog', (dialog) => {
    dialogs += 1;
    void dialog.dismiss();
  });
  const attack = 'We may close your account <img src=x onerror=alert(1)>.';
  await choose(page, makePdf([[attack]], { script: 'app.alert(1); alert(1);' }));
  await expect(page.locator('blockquote')).toContainText(attack);
  await expect(page.locator('main img')).toHaveCount(0);
  expect(dialogs).toBe(0);
});

test('can cancel while a PDF is being read', async ({ page }) => {
  await page.route('**/pdf.worker*.mjs', () => {
    // Never answered, so reading stays in progress.
  });
  await choose(page, makePdf(TERMS));
  await expect(page.getByRole('status').first()).toHaveText('Reading the PDF');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('textbox')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Check agreement' })).toBeVisible();
});
