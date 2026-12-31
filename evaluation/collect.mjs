// Saves each agreement as the text a person would get by copying the page.
// Texts are copyrighted, so they stay in the git-ignored evaluation/texts/.
// Only the URL, date, length and hash are recorded in manifest.json.
// Usage: node evaluation/collect.mjs [id ...]
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const here = import.meta.dirname;
const manifestPath = join(here, 'manifest.json');
const { development } = JSON.parse(readFileSync(join(here, 'sources.json'), 'utf8'));
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
const wanted = process.argv.slice(2);
mkdirSync(join(here, 'texts'), { recursive: true });

const browser = await chromium.launch();
await Promise.all(
  development
    .filter(({ id }) => wanted.length === 0 || wanted.includes(id))
    .map(async ({ id, url }) => {
      const page = await browser.newPage({ locale: 'en-US' });
      try {
        const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
        await page.waitForTimeout(4000);
        const text = await page.evaluate(
          () => (document.querySelector('main, article, [role=main]') ?? document.body).innerText,
        );
        if (!response?.ok() || text.length < 5000) {
          throw new Error(`status ${response?.status()}, ${text.length} characters`);
        }
        writeFileSync(join(here, 'texts', `${id}.txt`), text);
        manifest[id] = {
          set: 'development',
          url: page.url(),
          retrieved: new Date().toISOString().slice(0, 10),
          characters: text.length,
          sha256: createHash('sha256').update(text).digest('hex'),
        };
        console.log(`ok   ${id} ${text.length}`);
      } catch (error) {
        console.log(`FAIL ${id} ${error.message.split('\n')[0]}`);
        process.exitCode = 1;
      } finally {
        await page.close();
      }
    }),
);
await browser.close();
const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(manifestPath, `${JSON.stringify(sorted, null, 2)}\n`);
