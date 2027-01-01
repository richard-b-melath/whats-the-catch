import { describe, expect, it } from 'vitest';
import { MAX_CLAUSE_LENGTH, segment } from './segment.ts';

const slices = (text: string) => segment(text).map(({ span }) => text.slice(span.start, span.end));

/** The promises segment() makes for any input. */
function expectSound(text: string) {
  let position = 0;
  for (const { span, leadIn } of segment(text)) {
    expect(span.start).toBeGreaterThanOrEqual(position);
    expect(text.slice(position, span.start).trim()).toBe('');
    const quote = text.slice(span.start, span.end);
    expect(quote).toBe(quote.trim());
    expect(quote).not.toBe('');
    expect(quote.length).toBeLessThanOrEqual(MAX_CLAUSE_LENGTH);
    if (text.isWellFormed()) expect(quote.isWellFormed()).toBe(true);
    if (leadIn) expect(text.slice(leadIn.start, leadIn.end)).toMatch(/:$/);
    position = span.end;
  }
  expect(text.slice(position).trim()).toBe('');
}

describe('segment', () => {
  it('returns nothing for blank text', () => {
    expect(segment('')).toEqual([]);
    expect(segment(' \r\n\t\u00a0')).toEqual([]);
  });

  it('splits paragraphs at blank lines with any line ending', () => {
    for (const newline of ['\n', '\r\n', '\r', '\u2028']) {
      const text = ['First one.', '', 'Second one.'].join(newline);
      expect(slices(text)).toEqual(['First one.', 'Second one.']);
    }
  });

  it('joins a paragraph wrapped over several lines', () => {
    const text =
      'We may collect information about you when you\nuse the service, and we may\nkeep it.\n\nNext.';
    expect(slices(text)).toHaveLength(2);
  });

  it('attaches headings to what follows and remembers them', () => {
    const text =
      '4. Payments\n\nFees are due monthly.\n\nNo refunds are given.\n\nPrivacy\n\nWe collect data.';
    expect(slices(text)).toEqual([
      '4. Payments\n\nFees are due monthly.',
      'No refunds are given.',
      'Privacy\n\nWe collect data.',
    ]);
    expect(segment(text).map((clause) => clause.heading)).toEqual([
      '4. Payments',
      '4. Payments',
      'Privacy',
    ]);
  });

  it('joins a section number on its own line to its title', () => {
    const text = '1.\nWho we are\n\nWe run the service.';
    expect(segment(text)).toHaveLength(1);
    expect(segment(text)[0]?.heading).toBe('1. Who we are');
  });

  it('uses a title written at the start of its paragraph', () => {
    const text =
      '3. Extra Members\n\nYou can add people.\n\n4. Account Access. Keep it safe.\n\nWe may ask why.';
    expect(segment(text).map((clause) => clause.heading)).toEqual([
      '3. Extra Members',
      '4. Account Access',
      '4. Account Access',
    ]);
  });

  it('ends a list at the next numbered heading', () => {
    const text =
      'You must:\n\nBe human.\nObey the law.\n4. Account Security\n\nKeep your password safe.';
    expect(slices(text)).toEqual([
      'You must:\n\nBe human.\nObey the law.',
      '4. Account Security\n\nKeep your password safe.',
    ]);
  });

  it('starts a clause at each numbered line', () => {
    expect(slices('1.1 You must pay.\n1.2 You must not copy.\n(a) Be kind.')).toHaveLength(3);
  });

  it.each([
    ['direct', 'We will never:\n- sell your data\n- read your messages\n\nWe may change prices.'],
    [
      'spaced',
      'We will never:\n\n• sell your data\n\n• read your messages\n\nWe may change prices.',
    ],
    [
      'unmarked',
      'We will never:\n\nSell your data;\n\nRead your messages.\n\nWe may change prices.',
    ],
    [
      'numbered',
      'We will never:\n\n(a) sell your data\n\n(b) read your messages\n\nWe may change prices.',
    ],
  ])('keeps a %s list with its introduction', (_name, text) => {
    const [list, after, ...rest] = slices(text);
    expect(list).toMatch(/^We will never:[^]*messages\.?$/);
    expect(after).toBe('We may change prices.');
    expect(rest).toEqual([]);
  });

  it('keeps the introduction when a long list has to be split', () => {
    const items = Array.from(
      { length: 120 },
      (_, i) => `- share item number ${String(i)} with others`,
    );
    const text = `We will never:\n${items.join('\n')}`;
    const [first, ...rest] = segment(text);
    expect(first?.leadIn).toBeUndefined();
    expect(rest.length).toBeGreaterThan(0);
    for (const { leadIn } of rest) {
      expect(leadIn && text.slice(leadIn.start, leadIn.end)).toBe('We will never:');
    }
    expectSound(text);
  });

  it('splits long text without cutting a character in half', () => {
    expectSound('We may do this. '.repeat(1000));
    expectSound('😀'.repeat(5000));
    expectSound(`a${'😀'.repeat(5000)}`);
    expectSound('word '.repeat(3000));
  });

  it('covers every character of random messy text', () => {
    const pieces = [
      '\n',
      '\n\n',
      '\r\n',
      '\r',
      '\u2028',
      ' ',
      '\t',
      '\u00a0',
      '\u200b',
      '\uFEFF',
      '😀',
      '👩‍👩‍👧',
      'e\u0301',
      '1. ',
      '1.\n',
      '(a) ',
      '- ',
      '• ',
      'PAYMENT',
      'Privacy',
      'We will not:',
      'sell data',
      ';',
      ' or',
      '. ',
      ': ',
      'We may change these terms at any time without telling you, and continued use means you accept them. ',
      'x'.repeat(3100),
      'عربي',
      '<script>alert(1)</script>',
      '\u0000',
    ];
    let seed = 42;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let run = 0; run < 1500; run += 1) {
      const length = Math.floor(random() * 25);
      const text = Array.from({ length }, () => pieces[Math.floor(random() * pieces.length)]).join(
        '',
      );
      expectSound(text);
    }
  });

  it('handles the largest allowed document quickly', () => {
    for (const unit of ['We may change these terms. ', 'Terms\n\n', '- a\n', 'a', ' \n', '1.\n']) {
      const text = unit.repeat(Math.floor(500_000 / unit.length));
      const started = performance.now();
      segment(text);
      expect(performance.now() - started, JSON.stringify(unit)).toBeLessThan(2000);
    }
  });
});
