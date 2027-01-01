export type Language = 'en' | 'de';

// Words that mean something in both languages, such as "in" and "will", count for neither,
// except where leaving them out would make plain English hard to recognise.
const ENGLISH =
  /^(?:the|of|and|to|you|your|or|any|by|for|with|we|our|this|that|be|is|are|not|may|will|as|on|from|have|it)$/i;
const GERMAN =
  /^(?:der|die|das|und|oder|nicht|wir|sie|ihr|ihre|ihrer|ihnen|ist|sind|von|vom|zu|zum|zur|für|mit|den|dem|des|ein|eine|einer|eines|auf|im|bei|nach|durch|wird|werden|kann|können|sich|du|dein|deine|als|auch|uns|unsere)$/i;

const MINIMUM = 0.15;

function shares(text: string): Record<Language, number> {
  const words = text.slice(0, 50_000).match(/[\p{L}\p{M}]+/gu) ?? [];
  const share = (common: RegExp) =>
    words.length === 0 ? 0 : words.filter((word) => common.test(word)).length / words.length;
  return { en: share(ENGLISH), de: share(GERMAN) };
}

/**
 * The language of a text, if it is one the rules can read. Without this check, an agreement
 * in another language would look as if it had nothing to report.
 */
export function languageOf(text: string): Language | undefined {
  const { en, de } = shares(text);
  if (Math.max(en, de) < MINIMUM) return undefined;
  return de > en ? 'de' : 'en';
}

/** A clause can be in another language than the rest, for example in a linked policy. */
export function clauseLanguage(clause: string, rest: Language): Language {
  const { en, de } = shares(clause);
  if (en === de) return rest;
  return de > en ? 'de' : 'en';
}
