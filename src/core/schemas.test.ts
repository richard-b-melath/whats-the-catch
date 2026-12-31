import { describe, expect, it } from 'vitest';
import {
  findingSchema,
  reportSchema,
  RISK_CATEGORIES,
  sourceDocumentSchema,
  sourceSpanSchema,
} from './schemas.ts';
import type { Finding, Report } from './types.ts';

const finding: Finding = {
  id: 'f1',
  ruleId: 'renewal.automatic',
  category: 'auto-renewal',
  severity: 'medium',
  severityReason: 'Renews without asking again',
  clauseId: 'c1',
  evidence: [{ start: 0, end: 12 }],
  explanation: 'The plan renews by itself.',
  impact: 'You could be charged again.',
  nextStep: 'Note the renewal date.',
  confidence: 'strong',
};
const report: Report = {
  methodologyVersion: '0.0.0',
  clauses: [{ id: 'c1', span: { start: 0, end: 40 } }],
  findings: [finding],
};
const accepts = (schema: { safeParse: (v: unknown) => { success: boolean } }, value: unknown) =>
  schema.safeParse(value).success;

describe('sourceSpanSchema', () => {
  it('accepts a range with or without a page', () => {
    expect(accepts(sourceSpanSchema, { start: 0, end: 1 })).toBe(true);
    expect(accepts(sourceSpanSchema, { start: 3, end: 9, page: 2 })).toBe(true);
  });

  it.each([
    ['empty', { start: 4, end: 4 }],
    ['reversed', { start: 5, end: 4 }],
    ['negative', { start: -1, end: 4 }],
    ['fractional', { start: 0.5, end: 4 }],
    ['NaN', { start: NaN, end: 4 }],
    ['page zero', { start: 0, end: 4, page: 0 }],
    ['carrying its own quote', { start: 0, end: 4, quote: 'invented' }],
  ])('rejects a span that is %s', (_name, span) => {
    expect(accepts(sourceSpanSchema, span)).toBe(false);
  });
});

describe('sourceDocumentSchema', () => {
  it('keeps the text exactly as given', () => {
    const text = '  Terms\r\n\u00a0“quoted” 😀 ';
    expect(sourceDocumentSchema.parse({ source: 'paste', text }).text).toBe(text);
  });

  it('rejects a document without text', () => {
    expect(accepts(sourceDocumentSchema, { source: 'pdf', text: ' \n\t' })).toBe(false);
  });
});

describe('findingSchema', () => {
  it('accepts a complete finding in every category', () => {
    expect(RISK_CATEGORIES).toHaveLength(10);
    for (const category of RISK_CATEGORIES) {
      expect(accepts(findingSchema, { ...finding, category })).toBe(true);
    }
  });

  it.each([
    ['no evidence', { evidence: [] }],
    ['an unknown category', { category: 'other' }],
    ['an unknown severity', { severity: 'critical' }],
    ['no severity reason', { severityReason: ' ' }],
    ['no rule', { ruleId: '' }],
    ['a free-text quote', { quote: 'invented' }],
  ])('rejects a finding with %s', (_name, change) => {
    expect(accepts(findingSchema, { ...finding, ...change })).toBe(false);
  });
});

describe('reportSchema', () => {
  it('accepts reports with and without findings', () => {
    expect(accepts(reportSchema, report)).toBe(true);
    expect(accepts(reportSchema, { ...report, findings: [] })).toBe(true);
  });

  it.each([
    ['an overall score', { score: 7 }],
    ['no methodology version', { methodologyVersion: '' }],
    ['duplicate findings', { findings: [finding, finding] }],
    ['duplicate clauses', { clauses: [report.clauses[0], report.clauses[0]] }],
    ['a finding for a missing clause', { findings: [{ ...finding, clauseId: 'c9' }] }],
  ])('rejects a report with %s', (_name, change) => {
    expect(accepts(reportSchema, { ...report, ...change })).toBe(false);
  });
});
