import type { SourceDocument } from '../core/types.ts';

export const MAX_TEXT_LENGTH = 500_000;

export type IntakeResult =
  | { ok: true; document: SourceDocument }
  | { ok: false; reason: 'empty' | 'too-long' | 'link-only' };

/** Keeps the text exactly as pasted, because findings refer to positions in it. */
export function readPastedText(text: string): IntakeResult {
  const trimmed = text.trim();
  if (trimmed === '') return { ok: false, reason: 'empty' };
  if (text.length > MAX_TEXT_LENGTH) return { ok: false, reason: 'too-long' };
  if (/^(?:https?:\/\/|www\.)\S+$/i.test(trimmed)) return { ok: false, reason: 'link-only' };
  return { ok: true, document: { source: 'paste', text } };
}
