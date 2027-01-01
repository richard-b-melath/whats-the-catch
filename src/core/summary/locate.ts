import type { SourceSpan } from '../types.ts';

const plain = (character: string) => {
  // Models swap double and single quote marks inside a quote.
  if (/["\u2018\u2019\u02BC\u201C\u201D]/u.test(character)) return "'";
  return character.toLowerCase();
};

/** The text without spaces, with the original position of each remaining character. */
function compact(text: string) {
  let letters = '';
  const positions: number[] = [];
  for (let at = 0; at < text.length; at += 1) {
    const character = text.charAt(at);
    if (/[\s\u200B-\u200D\uFEFF]/u.test(character)) continue;
    const kept = plain(character);
    letters += kept;
    // Lower-casing can lengthen a character.
    for (let i = 0; i < kept.length; i += 1) positions.push(at);
  }
  return { letters, positions };
}

/** Shorter quotes are usually headings. */
const MIN_LENGTH = 35;

/** Finds quotes in one text. Only spacing, capitals and quote marks may differ. */
export function createLocator(text: string): (quote: string) => SourceSpan | undefined {
  const source = compact(text);
  return (quote) => {
    const wanted = compact(quote.replace(/^["'\s]+|["'\s.…]+$/gu, '')).letters;
    if (wanted.length < MIN_LENGTH) return undefined;
    const from = source.letters.indexOf(wanted);
    const start = source.positions[from];
    const last = source.positions[from + wanted.length - 1];
    if (from === -1 || start === undefined || last === undefined) return undefined;
    // Keeps the full stop, which was left out of the comparison.
    return { start, end: last + (/[.!?]/.test(text.charAt(last + 1)) ? 2 : 1) };
  };
}
