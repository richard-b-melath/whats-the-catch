import { describe, expect, it } from 'vitest';
import { analyze } from '../analyze.ts';
import { looksLikeAgreement } from '../document/agreement.ts';
import { groupFindings } from '../rules/group.ts';
import { createLocator } from './locate.ts';
import { createPointReader, readSummary, splitIntoParts, summaryRequest } from './summary.ts';

const TEXT = `Welcome.

If you cancel less than 30 days before renewal, your plan\u2019s next term  is still due.

We may close your account at any time.`;
const document = { source: 'paste' as const, text: TEXT };
const report = analyze(document);
const RENEWAL =
  "If you cancel less than 30 days before renewal, your plan's next term is still due.";
const MEANING = 'You still pay for the next term if you cancel less than 30 days before renewal.';
const read = (...points: object[]) =>
  createPointReader(document, report)(JSON.stringify({ points }));
const point = { quote: RENEWAL, kind: 'cost', meaning: MEANING };

describe('locator', () => {
  const locate = createLocator(TEXT);

  it('finds a quote when only spacing, capitals and quote marks differ', () => {
    const span = locate(RENEWAL.toUpperCase());
    expect(TEXT.slice(span?.start, span?.end)).toMatch(/^If you cancel.*still due\.$/);
  });

  it('refuses changed words and very short quotes', () => {
    expect(locate(RENEWAL.replace('30', '60'))).toBeUndefined();
    expect(locate('Welcome.')).toBeUndefined();
  });
});

describe('AI points', () => {
  it('keeps a point whose quote is on the page', () => {
    expect(read(point).map(({ meaning }) => meaning)).toEqual([MEANING]);
  });

  it.each([
    ['an invented quote', { quote: 'We will take your house if you ever cancel this plan.' }],
    ['a number the quote does not have', { meaning: 'You must pay $500 if you cancel too late.' }],
    ['a rule for the reader', { kind: 'reader_duty' }],
    ['an overstated effect', { meaning: "You can't sue the company if you cancel too late." }],
  ])('drops %s', (_, change) => {
    expect(read({ ...point, ...change })).toEqual([]);
  });

  it('drops clauses the rules already found, repeats and broken answers', () => {
    const known = 'We may close your account at any time';
    expect(
      read({ ...point, quote: known, meaning: 'The company can close your account.' }),
    ).toEqual([]);
    expect(read(point, point)).toHaveLength(1);
    expect(createPointReader(document, report)('not json')).toEqual([]);
  });
});

describe('summary', () => {
  const request = summaryRequest(document, groupFindings(report.findings), []);
  const answer = (explanation: string) =>
    request && readSummary(JSON.stringify({ explanation }), request);

  it('accepts what the findings support and removes overstated sentences', () => {
    const good = 'The company can close your account at any time.';
    expect(answer(good)).toBe(good);
    expect(answer(`${good} You can't take legal action against the company.`)).toBe(good);
  });

  it('rejects added numbers and verdicts', () => {
    expect(answer('The company can close your account within 14 days.')).toBeUndefined();
    expect(answer('This agreement is safe and you can accept it.')).toBeUndefined();
  });

  it('asks nothing when there is nothing to summarise', () => {
    expect(summaryRequest(document, [], [])).toBeUndefined();
  });
});

it('splits every part of a long agreement once, in order', () => {
  const text = Array.from(
    { length: 400 },
    (_, i) => `Clause ${i.toString()} says that the company may do some things and not others.`,
  ).join('\n\n');
  const { clauses } = analyze({ source: 'paste', text });
  const parts = splitIntoParts(text, clauses);
  expect(parts.length).toBeGreaterThan(2);
  for (const { start, end } of parts) expect(end - start).toBeLessThanOrEqual(9_000);
  expect(parts.map(({ start, end }) => text.slice(start, end)).join('')).toContain('Clause 399');
  expect(parts.every(({ start }, i) => start >= (parts[i - 1]?.end ?? 0))).toBe(true);
});

it('tells agreements from ordinary pages', () => {
  const terms =
    'By using this service you agree to these terms. We are not liable for loss. We may suspend or terminate access. Third parties provide some parts. ';
  expect(looksLikeAgreement(terms.repeat(4))).toBe(true);
  expect(looksLikeAgreement('A recipe for soup. Chop the onions and wait. '.repeat(40))).toBe(
    false,
  );
});
