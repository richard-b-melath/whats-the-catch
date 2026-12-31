import type { z } from './zod.ts';
import type * as schemas from './schemas.ts';

export type RiskCategory = z.infer<typeof schemas.riskCategorySchema>;
export type Severity = z.infer<typeof schemas.severitySchema>;
export type SourceSpan = z.infer<typeof schemas.sourceSpanSchema>;
export type SourceDocument = z.infer<typeof schemas.sourceDocumentSchema>;
export type Clause = z.infer<typeof schemas.clauseSchema>;
export type Finding = z.infer<typeof schemas.findingSchema>;
export type Report = z.infer<typeof schemas.reportSchema>;
