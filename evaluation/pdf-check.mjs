// Prints the development agreements to PDF, reads them back and compares the findings
// with those from the plain text. Usage: node evaluation/pdf-check.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { analyze } from '../src/core/analyze.ts';
import { buildPdfText } from '../src/ingest/pdf-text.ts';

const here = import.meta.dirname;
const manifest = JSON.parse(readFileSync(join(here, 'manifest.json'), 'utf8'));
const ids = Object.keys(manifest).filter((id) => manifest[id].set === 'development');
const LAYOUTS = {
  'one column': 'font: 11pt Georgia',
  'two columns': 'font: 9pt Arial; columns: 2; text-align: justify; hyphens: auto',
};
const small = 'style="font-size: 8px; margin-left: 2cm"';
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

async function readPages(data) {
  const pdf = await pdfjs.getDocument({ data, verbosity: 0, useWasm: false }).promise;
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const { items } = await (await pdf.getPage(number)).getTextContent();
    pages.push(
      items.map(({ str, transform, width, height, hasEOL }) => ({
        text: str,
        x: transform[4],
        y: transform[5],
        width,
        height,
        endsLine: hasEOL,
      })),
    );
  }
  return pages;
}

const count = (document) => {
  const counts = {};
  for (const { ruleId } of analyze(document).findings) counts[ruleId] = (counts[ruleId] ?? 0) + 1;
  return counts;
};

const browser = await chromium.launch();
await Promise.all(
  Object.entries(LAYOUTS).map(async ([layout, css]) => {
    const page = await browser.newPage();
    let same = 0;
    for (const id of ids) {
      const lines = readFileSync(join(here, 'texts', `${id}.txt`), 'utf8')
        .split('\n')
        .filter((line) => line.trim() !== '');
      await page.setContent(
        `<!doctype html><html lang="en"><style>body { ${css} } p { margin: 0 0 9pt }</style>${lines
          .map((line) => `<p>${escape(line)}</p>`)
          .join('')}`,
      );
      const data = await page.pdf({
        format: 'A4',
        margin: { top: '2cm', bottom: '2cm', left: '2cm', right: '2cm' },
        displayHeaderFooter: true,
        headerTemplate: `<span ${small}>Terms of use</span>`,
        footerTemplate: `<span ${small}>Page <span class="pageNumber"></span></span>`,
      });
      const { text, pageStarts } = buildPdfText(await readPages(new Uint8Array(data)));
      // Every line became a paragraph in the PDF, so compare with the same structure.
      const expected = count({ source: 'paste', text: lines.join('\n\n') });
      const actual = count({ source: 'pdf', text, pageStarts });
      const rules = new Set([...Object.keys(expected), ...Object.keys(actual)]);
      const changes = [...rules].filter((rule) => expected[rule] !== actual[rule]);
      if (changes.length === 0) same += 1;
      for (const rule of changes) {
        console.log(`${layout} ${id} ${rule}: ${expected[rule] ?? 0} -> ${actual[rule] ?? 0}`);
      }
    }
    console.log(`${layout}: same findings in ${same} of ${ids.length}`);
  }),
);
await browser.close();
