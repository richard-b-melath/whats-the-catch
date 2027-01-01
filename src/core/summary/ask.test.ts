import { describe, expect, it } from 'vitest';
import { analyze } from '../analyze.ts';
import { answerPrompt, findPassages, readAnswer, readSearchWords } from './ask.ts';

const TEXT = `We may sell your personal data to other companies.

We do not sell the data of children under 16.

Payments are refundable within 30 days of purchase.

Our office has a garden with many plants in it.`;
const document = { source: 'paste' as const, text: TEXT };
const report = analyze(document);
const quoteOf = ({ start, end }: { start: number; end: number }) => TEXT.slice(start, end);
const find = (question: string, ...words: string[]) =>
  findPassages(document, report, question, words);
const SELL = 'Do they sell my data?';
const answer = (question: string, reply: object) =>
  readAnswer(JSON.stringify(reply), document, report, find(question, 'refundable'), question);

describe('finding passages', () => {
  it('matches word forms and the suggested legal words', () => {
    expect(find('Any refunds?').map(quoteOf)[0]).toContain('refundable');
    expect(find('Can I get my money back?', 'refundable').map(quoteOf)[0]).toContain('refundable');
  });

  it('puts what the rules found first', () => {
    expect(find(SELL).map(quoteOf)[0]).toContain('We may sell');
  });

  it('finds nothing for an unrelated question', () => {
    expect(find('Is there parking?')).toEqual([]);
  });

  it('tells the model what the rules found', () => {
    const { user } = answerPrompt(document, report, find(SELL), SELL);
    const { known } = JSON.parse(user) as { known: string[] };
    expect(known.join()).toMatch(/sell/i);
  });
});

describe('answers', () => {
  const quote = 'Payments are refundable within 30 days of purchase.';
  const good = 'You can get a refund within 30 days of purchase.';

  it('accepts an answer with a real quote', () => {
    const result = answer('Any refunds?', { quote, found: true, answer: good });
    expect(result).toMatchObject({ found: true, text: good });
  });

  it.each([
    ['an invented quote', { quote: 'Payments are refundable within one full year.' }],
    ['an added number', { answer: 'You can get a refund within 90 days of purchase.' }],
    ['an answer the model was unsure of', { found: false }],
  ])('shows the closest passages instead of %s', (_, change) => {
    const result = answer('Any refunds?', { quote, found: true, answer: good, ...change });
    expect(result.found).toBe(false);
    expect(!result.found && result.closest.map(quoteOf)[0]).toContain('refundable');
  });

  it('never denies something the rules found', () => {
    const result = answer(SELL, {
      quote: 'We do not sell the data of children under 16.',
      found: true,
      answer: 'The company does not sell your personal data.',
    });
    expect(result.found).toBe(false);
    expect(!result.found && result.closest.map(quoteOf).join()).toContain('We may sell');
  });

  it('survives broken replies', () => {
    expect(readSearchWords('nope')).toEqual([]);
    expect(readAnswer('nope', document, report, [], SELL)).toEqual({ found: false, closest: [] });
  });
});
