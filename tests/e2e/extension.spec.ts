import AxeBuilder from '@axe-core/playwright';
import { chromium, expect, test as base, type BrowserContext, type Page } from '@playwright/test';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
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
      const folder = mkdtempSync(join(tmpdir(), 'whats-the-catch-'));
      cpSync('dist-extension', folder, { recursive: true });
      const file = join(folder, 'manifest.json');
      const manifest = JSON.parse(readFileSync(file, 'utf8')) as { host_permissions: string[] };
      manifest.host_permissions.push('http://127.0.0.1/*');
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
    // A real server, because tests can't intercept a tab that the extension opens.
    let current = '';
    const server = createServer(({ url }, response) => {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      response.end(url === '/terms' ? TERMS : url === '/cookies' ? COOKIES : current);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = `http://127.0.0.1:${(server.address() as AddressInfo).port.toString()}/`;
    await use({
      context,
      async open(html) {
        current = html;
        const page = await context.newPage();
        opened.push(page);
        await page.goto(address);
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
    server.closeAllConnections();
    server.close();
  },
});

test.describe.configure({ mode: 'default' });
test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || isMobile);

const SECRET = 'If you cancel less than 30 days before renewal, the whole next term is still due.';
const TERMS = `<title>Acme terms</title><main><h1>Terms</h1>
<p>By using Acme you agree to these terms. We are not liable for any loss of data.</p>
<p>We may <b>close your account</b> at any time without notice. Third parties run some parts.</p>
<p>${SECRET}</p><p>${'Our office has a garden with many plants in it. '.repeat(12)}</p></main>`;
const COOKIES = `<title>Acme cookies</title><main><h1>Cookies</h1>${'<p>Cookies are small text files. We use cookies to remember you. You can block cookies in your browser.</p>'.repeat(5)}<p>Advertising cookies follow you on other sites and build a profile of you.</p></main>`;
const SUMMARY = 'The company can close your account at any time without notice.';

/** The words on the page that the extension coloured. */
const marked = (page: Page, level: string) =>
  page
    .evaluate(
      (name) =>
        [...(CSS.highlights.get(name) ?? [])].map((range) =>
          range instanceof Range ? range.toString() : '',
        ),
      `whats-the-catch-${level}`,
    )
    .then((quotes) => quotes.join('\n'));

/** Stands in for Ollama. */
async function fakeOllama(context: BrowserContext, { fail = false } = {}) {
  await context.route(/:11434\//, async (route) => {
    if (route.request().url().endsWith('/api/tags')) {
      await route.fulfill({ json: { models: [{ name: 'local:1b' }] } });
      return;
    }
    const prompt = route.request().postData() ?? '';
    const isSummary = prompt.includes('explanation');
    const reply = async (content: object) => {
      await route.fulfill({ json: { message: { content: JSON.stringify(content) }, done: true } });
    };
    if (prompt.includes('legal synonyms')) {
      await reply({ words: ['renewal', 'terminate'] });
      return;
    }
    if (prompt.includes('You answer a question')) {
      await reply({
        quote: prompt.includes('helicopter')
          ? 'Yes, we lend every customer a free helicopter.'
          : SECRET,
        found: true,
        answer: 'You still owe the whole next term if you cancel too late.',
      });
      return;
    }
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
    await reply(content);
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
    await panel.getByText('AI also noticed').click();
    await expect(panel.getByText('You still pay for the next term.')).toBeVisible();
    const account = panel.getByRole('button', { name: /Your account/ });
    await expect(account).toContainText('High');
    await expect(panel.getByRole('button', { name: /Your content/ })).toContainText('None found');
    await expect(panel.getByText('take your house')).toHaveCount(0);
    await expect(panel.locator('main')).not.toContainText(/%|\/\s?10\b|score/i);

    const danger = panel.getByRole('listitem').filter({ hasText: 'close your account' }).first();
    await panel.getByRole('button', { name: 'Highlight on page' }).click();
    await expect.poll(() => marked(page, 'high')).toContain('We may close your account');
    await danger.locator('summary').click();
    await danger.getByRole('button', { name: 'Show on page' }).click();
    await expect
      .poll(() => marked(page, 'focus'))
      .toContain('We may close your account at any time without notice.');
    // Waits for the row to finish opening, because contrast is measured on screen.
    await expect(danger.locator('.fact.do p')).toBeInViewport();
    const { violations } = await new AxeBuilder({ page: panel }).analyze();
    expect(violations).toEqual([]);
  });
}

test('still lists the dangers when Ollama is not running', async ({ extension }) => {
  await extension.context.route(/:11434\//, (route) => route.abort('connectionrefused'));
  const { panel } = await extension.open(TERMS);
  await expect(panel.getByRole('alert')).toContainText('This needs Ollama');
  await expect(panel.getByText('Can suspend or close your account')).toBeVisible();
});

test('continues when the AI fails on a part', async ({ extension }) => {
  await fakeOllama(extension.context, { fail: true });
  const { panel } = await extension.open(TERMS);
  await expect(panel.getByText('couldn’t read 1 part')).toBeVisible();
  await expect(panel.getByText(SUMMARY)).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Scan again' })).toBeVisible();
});

test('checks linked terms from an ordinary page', async ({ extension }) => {
  const { panel } = await extension.open(
    `<h1>Sign up</h1><p>Create an account.</p><a href="/terms">Terms of Service</a>
     <a href="javascript:alert(1)">Privacy trick</a>`,
  );
  await expect(panel.getByRole('heading', { name: 'These aren’t the terms' })).toBeVisible();
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  expect((await new AxeBuilder({ page: panel }).analyze()).violations).toEqual([]);

  const before = extension.context.pages().length;
  await panel.getByRole('button', { name: 'Terms of Service' }).click();
  await expect(panel.getByRole('heading', { name: 'Terms of Service' })).toBeVisible();
  await expect(panel.getByText('Can suspend or close your account')).toBeVisible();
  await expect.poll(() => extension.context.pages().length).toBe(before);
  // The linked page is closed again, so there is nothing to show quotes on.
  await expect(panel.getByRole('button', { name: 'Highlight on page' })).toHaveCount(0);
});

test('can include parts of the page that are folded away', async ({ extension }) => {
  await fakeOllama(extension.context);
  const { panel } = await extension.open(
    TERMS.replace(
      '</main>',
      `<div hidden><p>We charge a late fee of 20 euros for every late payment.</p>${'Hidden words about fees and other things. '.repeat(200)}</div></main>`,
    ),
  );
  await expect(panel.getByText('don’t cover it yet')).toBeVisible();
  await expect(panel.getByText('Can charge extra fees or penalties')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Check it too' }).click();
  await expect(panel.getByText('Can charge extra fees or penalties')).toBeVisible();
  await expect(panel.getByText('don’t cover it yet')).toHaveCount(0);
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

test('scans again when the page changes', async ({ extension }) => {
  await fakeOllama(extension.context);
  const { page, panel } = await extension.open(TERMS);
  await expect(panel.getByText(SUMMARY)).toBeVisible();
  await page.goto(`${page.url()}cookies`);
  await expect(panel.getByRole('heading', { name: 'Acme cookies' })).toBeVisible();
  // A site the extension has no access to.
  await page.goto('data:text/html,<p>Elsewhere</p>');
  await expect(panel.getByRole('heading', { name: 'New site' })).toBeVisible();
  await expect(panel.getByRole('button')).toHaveCount(0);
});

test('explains a cookie pop-up, also inside a shadow root', async ({ extension }) => {
  const { page, panel } = await extension.open(
    `<h1>Jobs</h1><svg><a href="/x"><text>Privacy</text></a></svg><div id="host"></div>
     <template id="popup"><div role="dialog" style="position:fixed;inset:20% 20% auto;background:#fff">
     <p>We and our partners use cookies for personalised advertising. We create visit profiles by linking data.</p>
     <a href="/terms">Terms of use</a> <button>More options</button> <button>Allow only necessary</button>
     <button onclick="document.title='CLICKED'">Allow all</button></div></template>
     <script>host.attachShadow({mode:'open'}).append(popup.content.cloneNode(true))</script>`,
  );
  await expect(panel.getByRole('heading', { name: 'If you accept the cookies' })).toBeVisible();
  await expect(panel.getByText('Builds a profile of you')).toBeVisible();
  await expect(panel.getByText('To refuse, choose')).toContainText('Allow only necessary');
  await expect(panel.getByRole('button', { name: 'Terms of use' })).toBeVisible();
  await panel.getByText('Shows you targeted ads').click();
  await expect(panel.locator('blockquote').first()).toContainText('personalised advertising');
  expect((await new AxeBuilder({ page: panel }).analyze()).violations).toEqual([]);
  expect(await page.title()).not.toBe('CLICKED');
});

test('answers a question with the page’s own words', async ({ extension }) => {
  await fakeOllama(extension.context);
  const { panel } = await extension.open(TERMS);
  await expect(panel.getByText(SUMMARY)).toBeVisible();
  const field = panel.getByRole('textbox', { name: 'Ask about these terms' });
  await field.fill('What if I cancel late?');
  await field.press('Enter');
  const answers = panel.getByRole('log');
  await expect(answers.getByText('You still owe the whole next term')).toBeVisible();
  await expect(answers.locator('blockquote')).toHaveText(SECRET);
  await expect(field).toBeFocused();
  // Axe measures colours, so the sheet must have arrived.
  await panel.waitForTimeout(600);
  expect((await new AxeBuilder({ page: panel }).analyze()).violations).toEqual([]);

  await field.fill('Do I get a free helicopter when I cancel?');
  await field.press('Enter');
  await expect(answers.getByText('couldn’t find a clear answer')).toBeVisible();
  await expect(answers.getByText('we lend every customer')).toHaveCount(0);

  await field.press('Escape');
  await expect(panel.getByRole('region', { name: 'Questions' })).toBeHidden();
  await expect(field).toBeFocused();
});

test('copies the result and clears its colours when closed', async ({ extension }) => {
  await fakeOllama(extension.context);
  const { page, panel } = await extension.open(TERMS);
  await expect(panel.getByText(SUMMARY)).toBeVisible();
  await panel.evaluate(() => {
    navigator.clipboard.writeText = (text) => {
      document.title = text;
      return Promise.resolve();
    };
  });
  await panel.getByRole('button', { name: 'Copy result' }).click();
  await expect(panel.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await panel.title()).toContain('High: Can suspend or close your account');

  await panel.getByRole('button', { name: 'Highlight on page' }).click();
  await expect.poll(() => marked(page, 'high')).not.toBe('');
  await panel.close();
  await expect.poll(() => marked(page, 'high')).toBe('');
});

test('checks terms and cookies together, and adds to what was read', async ({ extension }) => {
  await fakeOllama(extension.context);
  const links = `<a href="/terms">Terms of Service</a> <a href="/cookies">Cookie Policy</a>`;
  const signUp = await extension.open(`<h1>Sign up</h1>${links}`);
  await signUp.panel.getByRole('button', { name: 'Check all 2 together' }).click();
  const both = 'Terms of Service · Cookie Policy';
  await expect(signUp.panel.getByRole('heading', { name: both })).toBeVisible({ timeout: 15_000 });
  await expect(signUp.panel.getByText('Cookies not rated')).toBeVisible();
  await signUp.panel.getByText('Can suspend or close your account').click();
  await expect(signUp.panel.getByText('From Terms of Service').first()).toBeVisible();

  const { page, panel } = await extension.open(TERMS.replace('</main>', `${links}</main>`));
  await panel.getByRole('button', { name: 'Check it too' }).click();
  await expect(panel.getByRole('heading', { name: 'Acme terms · Cookie Policy' })).toBeVisible({
    timeout: 15_000,
  });
  // The open page's own wording can still be shown on it.
  await panel.getByRole('button', { name: 'Highlight on page' }).click();
  await expect.poll(() => marked(page, 'high')).toContain('We may close your account');
});

test('says when a linked document could not be read', async ({ extension }) => {
  await fakeOllama(extension.context);
  const { panel } = await extension.open(
    `<h1>Sign up</h1><a href="/terms">Terms</a> <a href="/broken">Privacy Policy</a>`,
  );
  await panel.getByRole('button', { name: 'Check all 2 together' }).click();
  await expect(panel.getByText('Couldn’t read Privacy Policy')).toBeVisible({ timeout: 25_000 });
  await expect(panel.getByText('Can suspend or close your account')).toBeVisible();
});

test('tiles filter the list and long quotes start short', async ({ extension }) => {
  await fakeOllama(extension.context);
  const long = `We may sell your personal data to other companies${', including partners in many places'.repeat(8)}.`;
  const { panel } = await extension.open(TERMS.replace('</main>', `<p>${long}</p></main>`));
  const data = panel.getByRole('button', { name: /Your data/ });
  await data.click();
  await expect(data).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.getByText('Can suspend or close your account')).toHaveCount(0);

  await panel.getByText('Sells personal data').click();
  const quote = panel.locator('blockquote').first();
  const height = async () => (await quote.boundingBox())?.height ?? 0;
  await expect.poll(height).toBeGreaterThan(40);
  const before = await height();
  await panel.getByRole('button', { name: 'Read it all' }).click();
  await expect.poll(height).toBeGreaterThan(before);

  await panel.getByRole('button', { name: 'Show every topic' }).click();
  await expect(panel.getByText('Can suspend or close your account')).toBeVisible();
});

test('says that it cannot check an agreement in another language', async ({ extension }) => {
  const { panel } = await extension.open(
    `<html lang="fr"><h1>Conditions</h1>${'<p>Nous pouvons fermer votre compte à tout moment, sans préavis, et modifier les prix.</p>'.repeat(12)}`,
  );
  await expect(panel.getByRole('heading', { name: 'can’t read this language' })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Check this page anyway' })).toHaveCount(0);
});

test('reads a German agreement and explains it in English', async ({ extension }) => {
  const { panel } = await extension.open(
    `<html lang="de"><h1>Allgemeine Geschäftsbedingungen</h1>
    <p>Mit der Registrierung erklären Sie sich mit diesen Nutzungsbedingungen einverstanden.</p>
    <p>Wir können Ihr Konto jederzeit ohne Angabe von Gründen sperren.</p>
    <p>Ihr Abonnement verlängert sich automatisch um jeweils einen Monat, wenn Sie nicht kündigen.</p>
    <p>Die Haftung für leicht fahrlässig verursachte Schäden ist ausgeschlossen.</p>
    <p>Personenbezogene Daten verarbeiten wir nur, soweit es für den Vertrag erforderlich ist.</p>
    <p>Dritte sind an diesem Vertrag nicht beteiligt, und es gilt das Recht der Bundesrepublik Deutschland.</p>`,
  );
  await expect(panel.getByText('Can suspend or close your account')).toBeVisible();
  await expect(panel.getByText('Renews and charges automatically')).toBeVisible();
  await panel.getByText('Can suspend or close your account').click();
  await expect(panel.locator('blockquote').first()).toContainText('ohne Angabe von Gründen');
});
