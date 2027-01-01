import type { Clause, SourceSpan } from '../types.ts';

export const MAX_CLAUSE_LENGTH = 3000;
const MAX_HEADING_LENGTH = 100;
const MAX_LEAD_IN_LENGTH = 500;
/** Lines longer than this were not wrapped by a fixed-width layout such as a PDF or email. */
const UNWRAPPED_LENGTH = 120;

const BULLET = /^[•●▪◦‣·*–—-]\s+/u;
const NUMBERED =
  /^(?:\(?(?:\d{1,3}(?:\.\d{1,3})*|[a-z]|[ivxlc]{1,6})[.)]|\d{1,3}(?:\.\d{1,3})+|(?:section|article|artikel|abschnitt|ziffer)\s+\d+[.:]?|§\s?\d{1,3}[a-z]?[.:]?)(?:\s+|$)/iu;
const MARKER_ONLY = /^\(?(?:\d{1,3}(?:\.\d{1,3})*|[a-z]|[ivxlc]{1,6})[.)]?$/iu;
/** A section title at the start of its paragraph: "4. Account Access. Your login details..." */
const RUN_IN_HEADING = /^(\d{1,3}\.\s+\p{Lu}[^.!?;:]{1,80})\.\s/u;
const ENDS_SENTENCE = /[.!?;:]["'”’)\]]*$/u;
const LIST_CONTINUES = /(?:[;,]|\b(?:and|or|und|oder))$/iu;

interface Line {
  start: number;
  end: number;
  text: string;
  afterBlank: boolean;
}

interface Draft {
  start: number;
  end: number;
  heading: string | undefined;
  headingOnly: boolean;
  leadIn: SourceSpan | undefined;
  last: Line;
}

/** Trimmed, non-blank lines with their positions in the text. */
function readLines(text: string): Line[] {
  const lines: Line[] = [];
  let afterBlank = true;
  for (const match of text.matchAll(/[^\r\n\u2028\u2029]+|\r\n|[\r\n\u2028\u2029]/gu)) {
    const raw = match[0];
    if (/^[\r\n\u2028\u2029]/u.test(raw)) {
      // Two line breaks in a row mean a blank line.
      const before = text[match.index - 1];
      if (before !== undefined && /[\r\n\u2028\u2029]/u.test(before)) afterBlank = true;
      continue;
    }
    const trimmed = raw.trim();
    if (trimmed === '') {
      afterBlank = true;
      continue;
    }
    const start = match.index + raw.length - raw.trimStart().length;
    lines.push({ start, end: start + trimmed.length, text: trimmed, afterBlank });
    afterBlank = false;
  }
  return lines;
}

function isHeading(line: Line, previous: Line | undefined, next: Line | undefined): boolean {
  if (line.text.length > MAX_HEADING_LENGTH || !next) return false;
  if (MARKER_ONLY.test(line.text)) return true;
  if (BULLET.test(line.text) || /[.;,:]$/u.test(line.text)) return false;
  const words = line.text.replace(NUMBERED, '');
  if (!/^["“'‘(]?[\p{Lu}\p{N}]/u.test(words)) return false;
  // A short line inside a wrapped paragraph is not a heading.
  if (previous && !line.afterBlank && !MARKER_ONLY.test(previous.text)) {
    if (!ENDS_SENTENCE.test(previous.text) && previous.text.length > MAX_HEADING_LENGTH)
      return false;
  }
  return (
    next.afterBlank ||
    next.text.length > UNWRAPPED_LENGTH ||
    NUMBERED.test(line.text) ||
    words === words.toUpperCase()
  );
}

/** True when the line belongs to the list or paragraph introduced by a colon. */
function continuesLeadIn(draft: Draft, line: Line, heading: boolean): boolean {
  if (!draft.leadIn) return false;
  if (draft.last.end === draft.leadIn.end) return !NUMBERED.test(line.text) || !heading;
  // A numbered heading directly after an unnumbered list starts a new section.
  if (heading && NUMBERED.test(line.text) && !NUMBERED.test(draft.last.text)) return false;
  if (!line.afterBlank) return true;
  if (LIST_CONTINUES.test(draft.last.text)) return true;
  if (/^\p{Ll}/u.test(line.text)) return true;
  return !heading && (BULLET.test(line.text) || NUMBERED.test(line.text));
}

function startsNewClause(draft: Draft, line: Line): boolean {
  if (draft.headingOnly) return false;
  if (line.afterBlank || BULLET.test(line.text) || NUMBERED.test(line.text)) return true;
  return (
    ENDS_SENTENCE.test(draft.last.text) &&
    (draft.last.text.length > UNWRAPPED_LENGTH || line.text.length > UNWRAPPED_LENGTH)
  );
}

/** Splits an oversized range at sentence ends, or at spaces if a sentence is too long. */
function splitLong(text: string, span: SourceSpan): SourceSpan[] {
  if (span.end - span.start <= MAX_CLAUSE_LENGTH) return [span];
  const parts: SourceSpan[] = [];
  let start = span.start;
  let end = span.start;
  const push = (to: number) => {
    const raw = text.slice(start, to);
    const from = start + raw.length - raw.trimStart().length;
    const until = start + raw.trimEnd().length;
    if (until > from) parts.push({ start: from, end: until });
    start = to;
  };
  const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
  for (const sentence of sentences.segment(text.slice(span.start, span.end))) {
    const sentenceEnd = span.start + sentence.index + sentence.segment.length;
    if (sentenceEnd - start > MAX_CLAUSE_LENGTH && end > start) push(end);
    while (sentenceEnd - start > MAX_CLAUSE_LENGTH) {
      let cut = start + MAX_CLAUSE_LENGTH;
      const space = text.slice(start, cut).search(/\s\S*$/u);
      if (space > 0) cut = start + space;
      // Never separate the two halves of a character such as an emoji.
      else if (/[\uD800-\uDBFF]/.test(text.charAt(cut - 1))) cut -= 1;
      push(cut);
    }
    end = sentenceEnd;
  }
  push(span.end);
  return parts;
}

/**
 * Divides a document into clauses. Clauses are in order, never overlap, and
 * together contain every non-space character, so nothing is silently skipped.
 */
export function segment(text: string): Clause[] {
  const lines = readLines(text);
  const clauses: Clause[] = [];
  let draft: Draft | undefined;
  let heading: string | undefined;

  const finish = () => {
    if (!draft) return;
    const { leadIn } = draft;
    for (const span of splitLong(text, { start: draft.start, end: draft.end })) {
      clauses.push({
        id: `c${String(clauses.length + 1)}`,
        span,
        ...(draft.heading !== undefined && { heading: draft.heading }),
        ...(leadIn && span.start >= leadIn.end && { leadIn }),
      });
    }
    draft = undefined;
  };

  lines.forEach((line, index) => {
    const lineIsHeading = isHeading(line, lines[index - 1], lines[index + 1]);

    if (draft && continuesLeadIn(draft, line, lineIsHeading)) {
      draft.end = line.end;
      draft.last = line;
      return;
    }

    if (lineIsHeading) {
      const numbered = draft?.headingOnly === true && MARKER_ONLY.test(draft.last.text);
      if (!numbered) finish();
      heading = numbered && draft ? `${draft.last.text} ${line.text}` : line.text;
      const start: number = numbered && draft ? draft.start : line.start;
      draft = { start, end: line.end, heading, headingOnly: true, leadIn: undefined, last: line };
      return;
    }

    if (!draft || startsNewClause(draft, line)) {
      finish();
      heading = RUN_IN_HEADING.exec(line.text)?.[1] ?? heading;
      draft = {
        start: line.start,
        end: line.end,
        heading,
        headingOnly: false,
        leadIn: undefined,
        last: line,
      };
    }
    draft.end = line.end;
    draft.last = line;
    draft.headingOnly = false;
    draft.leadIn =
      line.text.endsWith(':') && line.text.length <= MAX_LEAD_IN_LENGTH
        ? { start: line.start, end: line.end }
        : undefined;
  });
  finish();
  return clauses;
}
