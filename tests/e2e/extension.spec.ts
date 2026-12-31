import AxeBuilder from '@axe-core/playwright';
import { chromium, expect, test as base, type BrowserContext, type Page } from '@playwright/test';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Extensions run only in Chromium. A test can't click the toolbar icon, which is what
// gives access to a page, so this copy of the extension gets access from its manifest.
interface Extension {
  context: BrowserContext;
  open: (html: string) => Promise<{ page: Page; panel: Page }>;
}

// Starting a browser with an extension is slow, so the whole file shares one.
const test = base.extend<{ extension: Extension }, { browserWithExtension: BrowserContext }>({
  browserWithExtension: [
    async ({ headless }, use) => {
      const folder = mkdtempSync(join(tmpdir(), 'terms-analyzer-'));
      cpSync('dist-extension', folder, { recursive: true });
      const file = join(folder, 'manifest.json');
      const manifest = JSON.parse(readFileSync(file, 'utf8')) as { host_permissions: string[] };
      manifest.host_permissions.push('http://terms.test/*');
      writeFileSync(file, JSON.stringify(manifest));
      const context = await chromium.launchPersistentContext('', {
        channel: 'chromium',
        headless,
        args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`],
      });
      await use(context);
      await context.close();
      rmSync(folder, { recursive: true, force: true });
    },
    { scope: 'worker', timeout: 60_000 },
  ],
  extension: async ({ browserWithExtension: context }, use) => {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const id = new URL(worker.url()).host;
    const opened: Page[] = [];
    await use({
      context,
      async open(html) {
        const page = await context.newPage();
        opened.push(page);
        await page.route('http://terms.test/**', (route) =>
          route.fulfill({ contentType: 'text/html', body: html }),
        );
        await page.goto('http://terms.test/');
        await page.bringToFront();
        const tab = await worker.evaluate(async () => {
          const [active] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
          return active?.id ?? 0;
        });
        const panel = await context.newPage();
        opened.push(panel);
        await panel.setViewportSize({ width: 360, height: 800 });
        await panel.goto(`chrome-extension://${id}/panel.html?tab=${tab.toString()}`);
        return { page, panel };
      },
    });
    for (const page of opened) await page.close();
    await context.unrouteAll({ behavior: 'ignoreErrors' });
  },
});

test.describe.configure({ mode: 'default' });
test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || isMobile);

const SECRET = 'If you cancel less than 30 days before renewal, the whole next term is still due.';
const TERMS = `<title>Acme terms</title><main><h1>Terms</h1>
<p>By using Acme you agree to these terms. We are not liable for any loss of data.</p>
<p>We may <b>close your account</b> at any time without notice. Third parties run some parts.</p>
<p>${SECRET}</p><p>${'Our office has a garden with many plants in it. '.repeat(12)}</p></main>`;
const SUMMARY = 'The company can close your account at any time without notice.';

/** Stands in for Ollama. */
async function fakeOllama(context: BrowserContext, { fail = false } = {}) {
  await context.route(/:11434\//, async (route) => {
    if (route.request().url().endsWith('/api/tags')) {
      await route.fulfill({ json: { models: [{ name: 'local:1b' }] } });
      return;
    }
    const isSummary = (route.request().postData() ?? '').includes('explanation');
    if (!isSummary && fail) {
      await route.fulfill({ status: 500, body: '' });
      return;
    }
    const content = isSummary
      ? { explanation: SUMMARY }
      : {
          points: [
            { quote: SECRET, kind: 'cost', meaning: 'You still pay for the next term.' },
            {
              quote: 'We will sell your house and your car if you leave us.',
              kind: 'cost',
              meaning: 'The company can take your house.',
            },
          ],
        };
    await route.fulfill({ json: { message: { content: JSON.stringify(content) }, done: true } });
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`summarises the page and shows quotes on it, in the ${theme} theme`, async ({
    extension,
  }) => {
    await fakeOllama(extension.context);
    const { page, panel } = await extension.open(TERMS);
    await panel.emulateMedia({ colorScheme: theme });
    await expect(panel.getByRole('heading', { name: 'Acme terms' })).toBeVisible();
    await expect(panel.getByText(SUMMARY)).toBeVisible();
    await expect(panel.getByText('You still pay for the next term.')).toBeVisible();
    await expect(panel.getByText('take your house')).toHaveCount(0);
    await expect(panel.locator('main')).not.toContainText(/%|\/\s?10\b|score/i);

    const danger = panel.getByRole('listitem').filter({ hasText: 'close your account' }).first();
    await danger.locator('summary').click();
    await danger.getByRole('button', { name: 'Show on page' }).click();
    await expect
      .poll(() => page.evaluate(() => getSelection()?.toString() ?? ''))
      .toContain('We may close your account at any time without notice.');
    const { violations } = await new AxeBuilder({ page: panel }).analyze();
    expect(violations).toEqual([]);
  });
}

test('still lists the dangers when Ollama is not running', async ({ extension }) => {
  await extension.context.route(/:11434\//, (route) => route.abort('connectionrefused'));
  const { panel } = await extension.open(TERMS);
  await expect(panel.getByRole('alert')).toContainText('Start Ollama');
  await expect(panel.getByText('Can suspend or close your account')).toBeVisible();
});

test('continues when the AI fails on a part', async ({ extension }) => {
  await fakeOllama(extension.context, { fail: true });
  const { panel } = await extension.open(TERMS);
  await expect(panel.getByText('couldn’t read 1 part')).toBeVisible();
  await expect(panel.getByText(SUMMARY)).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Scan again' })).toBeVisible();
});

test('offers the links to terms on an ordinary page', async ({ extension }) => {
  const { panel } = await extension.open(
    `<h1>Sign up</h1><p>Create an account.</p><a href="/terms">Terms of Service</a>
     <a href="javascript:alert(1)">Privacy trick</a>`,
  );
  await expect(panel.getByRole('heading', { name: 'doesn’t look like' })).toBeVisible();
  await expect(panel.getByRole('link')).toHaveText(['Terms of Service']);
});

test('warns when parts of the page are folded away', async ({ extension }) => {
  await fakeOllama(extension.context);
  const { panel } = await extension.open(
    TERMS.replace(
      '</main>',
      `<div hidden>${'Hidden words about fees and other things. '.repeat(200)}</div></main>`,
    ),
  );
  await expect(panel.getByText('wasn’t checked')).toBeVisible();
});

test('shows page text as text, never as HTML', async ({ extension }) => {
  await fakeOllama(extension.context);
  const { panel } = await extension.open(
    TERMS.replace('without notice', 'without notice &lt;img src=x onerror=alert(1)&gt;'),
  );
  await panel.getByText('Can suspend or close your account').click();
  await expect(panel.locator('blockquote').first()).toContainText('<img src=x');
  await expect(panel.locator('img')).toHaveCount(0);
});

test('asks for a new scan after the page changes', async ({ extension }) => {
  await fakeOllama(extension.context);
  const { page, panel } = await extension.open(TERMS);
  await expect(panel.getByText(SUMMARY)).toBeVisible();
  await page.reload();
  await expect(panel.getByRole('heading', { name: 'The page changed' })).toBeVisible();
});
