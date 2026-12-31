import { describe, expect, it } from 'vitest';
import { pageAt } from '../core/document/pages.ts';
import { buildPdfText, type PdfTextItem } from './pdf-text.ts';

/** Lines are 100 wide unless marked short, and 12 apart. Empty strings leave a gap. */
function page(lines: string[], { x = 0, top = 700 } = {}): PdfTextItem[] {
  return lines.flatMap((text, i) =>
    text === ''
      ? []
      : [
          {
            text: text.replace('<short>', ''),
            x,
            y: top - i * 12,
            width: text.includes('<short>') ? 40 : 100,
            height: 10,
            endsLine: true,
          },
        ],
  );
}
const read = (...pages: PdfTextItem[][]) => buildPdfText(pages).text;

describe('buildPdfText', () => {
  it('joins wrapped lines and separates paragraphs', () => {
    expect(
      read(page(['We may change these', 'terms at any time.<short>', '', 'You agree to this.'])),
    ).toBe('We may change these terms at any time.\n\nYou agree to this.');
  });

  it('keeps list items on their own lines', () => {
    expect(read(page(['We may collect all of:', '• your name and', '• your address']))).toBe(
      'We may collect all of:\n• your name and\n• your address',
    );
  });

  it.each([
    ['we may termi-', 'nate it', 'we may terminate it'],
    ['payments are non-', 'refundable', 'payments are non-refundable'],
    ['sent to a third-', 'Party site', 'sent to a third-Party site'],
    ['a location-', 'based offer', 'a location-based offer'],
    ['both pre-', 'and post-sale', 'both pre- and post-sale'],
    ['call 1-', '800-555', 'call 1-800-555'],
    ['we re\u00AD', 'serve it', 'we reserve it'],
  ])('repairs "%s" + "%s"', (first, second, expected) => {
    expect(read(page([first, second]))).toBe(expected);
  });

  it('uses the rest of the document to repair a broken word', () => {
    expect(read(page(['An in-product message.', 'It is an in-', 'product message.']))).toContain(
      'It is an in-product message.',
    );
  });

  it('adds a space where separate runs on a line have a gap', () => {
    const run = { y: 700, width: 30, height: 10, endsLine: false };
    expect(
      read([
        { ...run, text: 'We', x: 0 },
        { ...run, text: 'may', x: 35 },
        { ...run, text: 'be', x: 65 },
      ]),
    ).toBe('We maybe');
  });

  it('reads two columns, joining a sentence that goes on in the next one', () => {
    const left = page(['A short title<short>', '', 'WE LIMIT OUR', 'LIABILITY TO']);
    const right = page(['THE AMOUNT PAID', 'BY YOU.<short>'], { x: 120 });
    expect(read([...left, ...right])).toBe(
      'A short title\n\nWE LIMIT OUR LIABILITY TO THE AMOUNT PAID BY YOU.',
    );
  });

  it('joins a sentence across pages and records where each page starts', () => {
    const { text, pageStarts } = buildPdfText([
      page(['We may close your']),
      [],
      page(['account at any time.']),
    ]);
    expect(text).toBe('We may close your account at any time.');
    const document = { source: 'pdf' as const, text, pageStarts };
    expect(pageAt(document, 0)).toBe(1);
    expect(pageAt(document, text.indexOf('your'))).toBe(1);
    expect(pageAt(document, text.indexOf('account'))).toBe(3);
  });

  it('drops headers, footers and page numbers, but not repeated text in the middle', () => {
    const pages = ['One', 'Two', 'Three', 'Four'].map((name, i) =>
      page([
        'Example Terms',
        '',
        `${name} begins here.<short>`,
        '',
        'The same rule applies.<short>',
        '',
        `${name} ends here.<short>`,
        '',
        `Page ${(i + 1).toString()} of 4`,
      ]),
    );
    const text = read(...pages);
    expect(text).not.toMatch(/Example Terms|Page \d/);
    expect(text.match(/The same rule applies/g)).toHaveLength(4);
  });

  it('reports pages with almost no text', () => {
    const full = page(['This page has plenty of text.']);
    expect(buildPdfText([full, [], full, page(['7'])]).emptyPages).toEqual([2, 4]);
  });

  it('copes with nothing at all and with damaged characters', () => {
    expect(buildPdfText([[], []])).toEqual({ text: '', pageStarts: [0, 0], emptyPages: [1, 2] });
    expect(read(page(['We\u0000may\uD800 close']))).toBe('We may close');
  });
});
