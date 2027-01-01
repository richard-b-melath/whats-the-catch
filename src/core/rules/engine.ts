import { clauseLanguage, languageOf, type Language } from '../document/language.ts';
import type { Clause, Finding, SourceSpan } from '../types.ts';
import {
  foldGerman,
  GERMAN_ABBREVIATION,
  GERMAN_EXCEPTION,
  GERMAN_NEGATABLE,
  GERMAN_NEGATED,
  GERMAN_REGIONAL,
  GERMAN_RULES,
} from './german.ts';
import { NEGATABLE, RULES } from './rules.ts';
import { rate } from './severity.ts';
import { EXCEPTION, NEGATED } from './shared.ts';
import type { Adjustment, Rule } from './types.ts';

interface Sentence {
  span: SourceSpan;
  /** Normalised for matching. Never shown to the user. */
  text: string;
  /** The list introduction this sentence depends on. */
  leadIn: { span: SourceSpan; text: string } | undefined;
}

const LINE_BREAK = /[ \t]*[\r\n\u2028\u2029]+\s*/gu;
const STARTS_ITEM = /^(?:[•●▪◦‣·*–—-]\s|\(?\w{1,4}[.)]\s)/u;
const ABBREVIATION = /\b(?:Inc|Ltd|Corp|Co|No|U\.S|U\.K|e\.g|i\.e|etc|vs|Sec)\.\s*$/u;
const REGIONAL =
  /\bif you(?:'re| are| live| reside)\b[^.]{0,60}\b(?:U\.?S\.?|United States|Canad\w+|Europe\w*|EU|EEA|UK|United Kingdom|Switzerland|California)\b/i;

const clean = (text: string) =>
  text
    .replace(/[\u2018\u2019\u02BC]/gu, "'")
    .replace(/[\u201C\u201D]/gu, '"')
    .replace(/[\u200B-\u200D\uFEFF]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();

interface Wording {
  rules: readonly Rule[];
  normalise: (text: string) => string;
  abbreviation: RegExp;
  negated: RegExp;
  exception: RegExp;
  regional: RegExp;
  negatable: Readonly<Partial<Record<string, RegExp>>>;
}

const WORDING: Readonly<Record<Language, Wording>> = {
  en: {
    rules: RULES,
    normalise: clean,
    abbreviation: ABBREVIATION,
    negated: NEGATED,
    exception: EXCEPTION,
    regional: REGIONAL,
    negatable: NEGATABLE,
  },
  de: {
    rules: GERMAN_RULES,
    normalise: (text) => foldGerman(clean(text)),
    abbreviation: GERMAN_ABBREVIATION,
    negated: GERMAN_NEGATED,
    exception: GERMAN_EXCEPTION,
    regional: GERMAN_REGIONAL,
    negatable: GERMAN_NEGATABLE,
  },
};

/** Splits a clause into sentences without breaking lines that were only wrapped. */
function readSentences(
  text: string,
  clause: Clause,
  { normalise, abbreviation }: Wording,
): Sentence[] {
  const { start, end } = clause.span;
  const raw = text.slice(start, end);
  const isList = /:[ \t]*[\r\n\u2028\u2029]/u.test(raw) || clause.leadIn !== undefined;
  // Same length as the original, so positions still match.
  const unwrapped = raw.replace(LINE_BREAK, (gap: string, at: number) => {
    const next = raw.slice(at + gap.length, at + gap.length + 8);
    const previous = raw.slice(Math.max(0, at - 2), at);
    const keep =
      /\n\s*\n|\r\n\s*\r\n/.test(gap) ||
      STARTS_ITEM.test(next) ||
      /[.!?;:]["')\]]?$/u.test(previous) ||
      (isList && !/^\p{Ll}/u.test(next));
    return keep ? gap : ' '.repeat(gap.length);
  });

  const sentences: Sentence[] = [];
  let leadIn = clause.leadIn && {
    span: clause.leadIn,
    text: normalise(text.slice(clause.leadIn.start, clause.leadIn.end)),
  };
  let from = 0;
  const parts = [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(unwrapped)];
  parts.forEach(({ index, segment }, i) => {
    const to = index + segment.length;
    if (i < parts.length - 1 && abbreviation.test(segment)) return;
    const piece = raw.slice(from, to);
    const span = {
      start: start + from + piece.length - piece.trimStart().length,
      end: start + from + piece.trimEnd().length,
    };
    from = to;
    if (span.end <= span.start) return;
    const sentence = { span, text: normalise(piece), leadIn };
    sentences.push(sentence);
    if (sentence.text.endsWith(':')) leadIn = { span, text: sentence.text };
  });
  return sentences;
}

const any = (patterns: readonly RegExp[] | undefined, text: string) =>
  patterns?.some((pattern) => pattern.test(text)) ?? false;

/** Returns the spans that support the rule in this sentence, or undefined. */
function matchSentence(
  rule: Rule,
  sentence: Sentence,
  { negatable, negated, exception }: Wording,
): SourceSpan[] | undefined {
  const meets = (text: string) =>
    any(rule.match, text) &&
    (rule.require?.every((pattern) => pattern.test(text)) ?? true) &&
    !any(rule.exclude, text);

  const { leadIn, span, text } = sentence;
  const withLeadIn = leadIn ? `${leadIn.text} ${text}` : text;
  if (any(rule.exclude, text)) return undefined;
  const alone = meets(text);
  if (!alone && !(leadIn && !meets(leadIn.text) && meets(withLeadIn))) return undefined;

  const negation = negatable[rule.id];
  if (negation) {
    // A promise not to do something is only a finding if it has an exception.
    if (leadIn && negated.test(leadIn.text) && !exception.test(withLeadIn)) return undefined;
    if (negation.test(text) && !exception.test(text)) return undefined;
  }
  return alone || !leadIn ? [span] : [leadIn.span, span];
}

/** Applies every rule to every clause. The same text always gives the same findings. */
export function detect(text: string, clauses: readonly Clause[]): Finding[] {
  const findings: Finding[] = [];
  const main = languageOf(text) ?? 'en';
  const read = clauses.map((clause) => {
    const raw = text.slice(clause.span.start, clause.span.end);
    const wording = WORDING[clauseLanguage(raw, main)];
    return { clause, wording, clauseText: wording.normalise(raw) };
  });
  const linked = new Map<Rule, Adjustment | undefined>(
    Object.values(WORDING).flatMap((wording) => {
      const texts = read.filter((other) => other.wording === wording);
      return wording.rules.map((rule) => [
        rule,
        rule.lowerElsewhere?.find(({ pattern }) =>
          texts.some(({ clauseText }) => pattern.test(clauseText)),
        ),
      ]);
    }),
  );
  for (const { clause, wording, clauseText } of read) {
    const sentences = readSentences(text, clause, wording);
    for (const rule of wording.rules) {
      if (findings.some((f) => f.clauseId === clause.id && f.ruleId === rule.unless)) continue;
      const evidence = new Map<number, SourceSpan>();
      const matched: string[] = [];
      for (const sentence of sentences) {
        const spans = matchSentence(rule, sentence, wording);
        if (!spans) continue;
        matched.push(sentence.text);
        for (const span of spans) evidence.set(span.start, span);
      }
      if (evidence.size === 0) continue;

      const raised = rule.raise.find(({ pattern }) => matched.some((text) => pattern.test(text)));
      const lowered =
        rule.lower.find(({ pattern }) => pattern.test(clauseText)) ?? linked.get(rule);
      const severity = rate(rule.start, raised !== undefined, lowered !== undefined);
      const reasons = [`Starts at ${rule.start} because ${rule.startReason}.`];
      if (raised) reasons.push(`Raised because ${raised.reason}.`);
      if (lowered) reasons.push(`Lowered because ${lowered.reason}.`);
      const regional = wording.regional.test(clauseText);
      if (regional) reasons.push('The clause may apply only in some places.');
      findings.push({
        id: `${rule.id}@${clause.id}`,
        ruleId: rule.id,
        category: rule.category,
        severity,
        severityReason: reasons.join(' '),
        clauseId: clause.id,
        evidence: [...evidence.values()].sort((a, b) => a.start - b.start),
        explanation: rule.explanation,
        impact: rule.impact,
        nextStep: rule.nextStep,
        confidence: regional ? 'possible' : 'strong',
      });
    }
  }
  return findings;
}
