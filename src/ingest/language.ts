const COMMON =
  /^(?:the|of|and|to|you|your|or|any|by|for|with|we|our|this|that|be|is|are|not|may|will|as|on|from|have|it)$/i;

/**
 * The rules only read English. Without this check, an agreement in another
 * language would look as if it had nothing to report.
 */
export function looksEnglish(text: string): boolean {
  const words = text.slice(0, 50_000).match(/[\p{L}\p{M}]+/gu) ?? [];
  if (words.length === 0) return false;
  return words.filter((word) => COMMON.test(word)).length / words.length >= 0.15;
}
