import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const CLAUSE = 'We may close your account at any time.';
const GOOD = 'The company can close your account whenever it wants to.';

interface Fake {
  models?: unknown[];
  answer?: string;
  /** Resolves when the answer may be sent. */
  hold?: Promise<void>;
}

/** Stands in for Ollama and records the requests it gets. */
async function fakeOllama(page: Page, { models, answer = GOOD, hold }: Fake = {}) {
  const bodies: string[] = [];
  await page.route(/:11434\//, async (route) => {
    if (route.request().url().endsWith('/api/tags')) {
      await route.fulfill({
        headers,
        json: { models: models ?? [{ name: 'local:1b' }, { name: 'other:3b' }] },
      });
      return;
    }
    bodies.push(route.request().postData() ?? '');
    await hold;
    await route
      .fulfill({
        headers,
        json: { message: { content: JSON.stringify({ explanation: answer }) }, done: true },
      })
      .catch(() => undefined);
  });
  return bodies;
}

const turnOn = (page: Page) => page.getByRole('radio', { name: /^Ollama/ }).click();
const explain = (page: Page) => page.getByRole('button', { name: 'Explain with AI' });

async function analyze(page: Page, text = `A private first line.\n\n${CLAUSE}`) {
  await page.getByRole('textbox', { name: /^Paste an agreement/ }).fill(text);
  await page.getByRole('button', { name: 'Check agreement' }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('AI is off by default and contacts nothing', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await expect(page.getByRole('radio', { name: /^Off/ })).toBeChecked();
  await analyze(page);
  await expect(explain(page)).toHaveCount(0);
  expect(requests.filter((url) => url.includes('11434'))).toEqual([]);
});

test('unfinished options are visible but cannot be chosen', async ({ page }) => {
  await expect(page.getByRole('radio', { name: /^Your own API/ })).toBeDisabled();
  await expect(page.getByRole('radio', { name: /^Our plans/ })).toBeDisabled();
});

for (const theme of ['light', 'dark'] as const) {
  test(`explains one clause without changing the finding, in the ${theme} theme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.reload();
    const bodies = await fakeOllama(page);
    await turnOn(page);
    await expect(page.getByText('Connected to Ollama.')).toBeVisible();
    await page.getByRole('combobox', { name: 'Model' }).selectOption('other:3b');
    await analyze(page);
    const article = page.getByRole('article');
    const before = await article.locator('dl').innerText();
    expect(bodies).toEqual([]);

    await explain(page).click();
    await expect(article).toContainText('AI explanation by other:3b');
    await expect(article).toContainText(GOOD);
    await expect(article).toContainText('AI can be wrong');
    expect(await article.locator('dl').innerText()).toBe(before);
    await expect(article.locator('.severity')).toHaveText('High');
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toContain(CLAUSE);
    expect(bodies[0]).toContain('"model":"other:3b"');
    expect(bodies[0]).not.toContain('private');

    await page.getByText('AI explanations: on').click();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });
}

test('hides an answer that does not match the clause', async ({ page }) => {
  await fakeOllama(page, { answer: 'The company must give you 90 days before closing it.' });
  await turnOn(page);
  await analyze(page);
  await explain(page).click();
  await expect(page.getByRole('article')).toContainText('didn’t match the clause');
  await expect(page.getByRole('article')).not.toContainText('90 days');
});

test('can cancel an explanation and turn AI off again', async ({ page }) => {
  await fakeOllama(page, {
    hold: new Promise(() => {
      // Never answers.
    }),
  });
  await turnOn(page);
  await analyze(page);
  await explain(page).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(explain(page)).toBeFocused();
  await page.getByText('AI explanations: on').click();
  await page.getByRole('radio', { name: /^Off/ }).click();
  await expect(explain(page)).toHaveCount(0);
});

test('explains what to do when Ollama is missing, then connects', async ({ page }) => {
  await page.route(/:11434\//, (route) => route.abort());
  await turnOn(page);
  await expect(page.getByText('Ollama didn’t answer')).toBeVisible();
  await page.unroute(/:11434\//);
  await fakeOllama(page);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Connected to Ollama.')).toBeVisible();
});

test('does not offer cloud models', async ({ page }) => {
  await fakeOllama(page, { models: [{ name: 'big:120b-cloud' }] });
  await turnOn(page);
  await expect(page.getByText('no suitable model on this computer')).toBeVisible();
});

test('fits a 320px screen with AI on', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await fakeOllama(page, {
    models: [{ name: 'a-very-long-model-name-for-a-small-screen:latest' }],
  });
  await turnOn(page);
  await expect(page.getByRole('combobox', { name: 'Model' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
