import { describe, expect, it } from 'vitest';
import { segment } from '../document/segment.ts';
import type { Finding, Report, SourceDocument, SourceSpan } from '../types.ts';
import { findEvidenceProblems, quoteAt } from './verify.ts';

const text = 'Your plan renews by itself 😀.\n\nFees are not refunded.';
const document: SourceDocument = { source: 'paste', text };
const clauses = segment(text);
const spanOf = (quote: string): SourceSpan => {
  const start = text.indexOf(quote);
  return { start, end: start + quote.length };
};
const reportWith = (...evidence: SourceSpan[]): Report => ({
  methodologyVersion: '0.1.0',
  clauses,
  findings: [
    {
      id: 'f1',
      ruleId: 'r1',
      category: 'auto-renewal',
      severity: 'medium',
      severityReason: 'Charges again',
      clauseId: 'c1',
      evidence,
      explanation: 'It renews.',
      impact: 'You pay again.',
      nextStep: 'Set a reminder.',
      confidence: 'strong',
    } satisfies Finding,
  ],
});

describe('quoteAt', () => {
  it('returns the exact original wording', () => {
    expect(quoteAt(document, spanOf('renews by itself 😀'))).toBe('renews by itself 😀');
    expect(quoteAt(document, { start: 0, end: text.length })).toBe(text);
  });

  const emoji = text.indexOf('😀');
  it.each([
    ['past the end', { start: 0, end: text.length + 1 }],
    ['before the start', { start: -5, end: 4 }],
    ['reversed', { start: 9, end: 3 }],
    ['empty', { start: 3, end: 3 }],
    ['fractional', { start: 0.5, end: 3 }],
    ['not a number', { start: NaN, end: 3 }],
    ['only spaces', { start: text.indexOf('\n'), end: text.indexOf('\n') + 2 }],
    ['ending inside an emoji', { start: 0, end: emoji + 1 }],
    ['starting inside an emoji', { start: emoji + 1, end: emoji + 3 }],
  ])('rejects a span %s', (_name, span) => {
    expect(quoteAt(document, span)).toBeUndefined();
  });
});

describe('findEvidenceProblems', () => {
  it('accepts evidence from the named clause', () => {
    expect(findEvidenceProblems(document, reportWith(spanOf('renews by itself')))).toEqual([]);
  });

  it('rejects a real quote taken from a different clause', () => {
    expect(findEvidenceProblems(document, reportWith(spanOf('not refunded')))).toEqual([
      'Finding f1 quotes text outside its clause',
    ]);
  });

  it('rejects a report made for another document', () => {
    const other: SourceDocument = { source: 'paste', text: 'Short.' };
    expect(findEvidenceProblems(other, reportWith(spanOf('renews'))).length).toBeGreaterThan(0);
  });

  it('checks every piece of evidence, not only the first', () => {
    const report = reportWith(spanOf('renews'), { start: 0, end: 9999 });
    expect(findEvidenceProblems(document, report)).toHaveLength(1);
  });

  it('accepts evidence in the introduction of a split list', () => {
    const report = reportWith(spanOf('Your plan'));
    report.clauses = [
      { id: 'c1', span: spanOf('Fees are not refunded.'), leadIn: spanOf('Your plan') },
    ];
    expect(findEvidenceProblems(document, report)).toEqual([]);
  });

  it('rejects a malformed report', () => {
    expect(findEvidenceProblems(document, reportWith()).length).toBeGreaterThan(0);
  });
});
