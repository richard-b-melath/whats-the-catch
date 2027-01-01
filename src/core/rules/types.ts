import type { RiskCategory, Severity } from '../types.ts';

export interface Adjustment {
  pattern: RegExp;
  /** Completes "Raised because ..." or "Lowered because ...". */
  reason: string;
}

/**
 * Patterns run on one sentence at a time, after curly quotes and line breaks
 * are normalised. List items are read together with their introduction.
 */
export interface Rule {
  id: string;
  category: RiskCategory;
  title: string;
  /** Any of these makes the sentence a candidate. */
  match: RegExp[];
  /** All of these must also be present in the sentence. */
  require?: RegExp[];
  /** Any of these rules the sentence out. */
  exclude?: RegExp[];
  /** Skipped when this earlier rule already matched the clause. */
  unless?: string;
  start: Severity;
  startReason: string;
  /** Checked in the matching sentences. */
  raise: Adjustment[];
  /** Checked in the whole clause. Must meet all four conditions in step 3. */
  lower: Adjustment[];
  /** Checked in every other clause. The pattern must name what it limits. */
  lowerElsewhere?: Adjustment[];
  explanation: string;
  impact: string;
  nextStep: string;
}
