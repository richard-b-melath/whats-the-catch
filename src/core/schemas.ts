import { z } from 'zod';

// Zod otherwise compiles validators with `new Function`, which the content
// security policy will forbid.
z.config({ jitless: true });

export const RISK_CATEGORIES = [
  'privacy',
  'financial',
  'auto-renewal',
  'cancellation-refunds',
  'content-licence',
  'liability',
  'dispute-resolution',
  'termination',
  'unilateral-changes',
  'consumer-rights',
] as const;

export const SEVERITIES = ['high', 'medium', 'low'] as const;

export const riskCategorySchema = z.enum(RISK_CATEGORIES);
export const severitySchema = z.enum(SEVERITIES);
const requiredText = z.string().trim().min(1);
const offset = z.int().nonnegative();

/**
 * A range in `SourceDocument.text`, end exclusive, in UTF-16 code units, so
 * that `text.slice(start, end)` returns the exact original wording.
 */
export const sourceSpanSchema = z
  .strictObject({
    start: offset,
    end: offset,
    page: z.int().positive().optional(),
  })
  .refine((span) => span.end > span.start, { error: 'Span must not be empty or reversed' });

export const sourceDocumentSchema = z.strictObject({
  source: z.enum(['paste', 'pdf']),
  text: z.string().refine((text) => text.trim() !== '', { error: 'Document has no text' }),
  /** For PDFs: where the text of each page starts. */
  pageStarts: z.array(z.number().int().nonnegative()).min(1).optional(),
});

export const clauseSchema = z.strictObject({
  id: requiredText,
  span: sourceSpanSchema,
  heading: requiredText.optional(),
  /** Set when a long list was split: the introduction the items depend on, such as "We will never:". */
  leadIn: sourceSpanSchema.optional(),
});

/** Evidence is stored as spans only. Quotes are always cut from the source text. */
export const findingSchema = z.strictObject({
  id: requiredText,
  ruleId: requiredText,
  category: riskCategorySchema,
  severity: severitySchema,
  severityReason: requiredText,
  clauseId: requiredText,
  evidence: z.array(sourceSpanSchema).min(1),
  explanation: requiredText,
  impact: requiredText,
  nextStep: requiredText,
  confidence: z.enum(['strong', 'possible']),
});

/** Strict, so an overall score cannot be added without changing this contract. */
export const reportSchema = z
  .strictObject({
    methodologyVersion: requiredText,
    clauses: z.array(clauseSchema),
    findings: z.array(findingSchema),
  })
  .superRefine((report, context) => {
    const clauses = new Map(report.clauses.map((clause) => [clause.id, clause]));
    if (clauses.size !== report.clauses.length) {
      context.addIssue({ code: 'custom', path: ['clauses'], message: 'Clause ids must be unique' });
    }
    if (new Set(report.findings.map((finding) => finding.id)).size !== report.findings.length) {
      context.addIssue({
        code: 'custom',
        path: ['findings'],
        message: 'Finding ids must be unique',
      });
    }
    report.findings.forEach((finding, index) => {
      if (!clauses.has(finding.clauseId)) {
        context.addIssue({
          code: 'custom',
          path: ['findings', index, 'clauseId'],
          message: 'Finding refers to a clause that does not exist',
        });
      }
    });
  });
