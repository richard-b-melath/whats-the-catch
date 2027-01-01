import { expect, it } from 'vitest';
import { MAX_TEXT_LENGTH, readPastedText } from './text.ts';

it('keeps pasted text unchanged', () => {
  const text = '\n  1. Terms\r\n“Hi” 😀\u00a0 ';
  expect(readPastedText(text)).toEqual({ ok: true, document: { source: 'paste', text } });
});

it('accepts text at the limit and rejects one character more', () => {
  expect(readPastedText('a'.repeat(MAX_TEXT_LENGTH)).ok).toBe(true);
  expect(readPastedText('a'.repeat(MAX_TEXT_LENGTH + 1))).toEqual({
    ok: false,
    reason: 'too-long',
  });
});

it.each(['', ' \n\t\u00a0 '])('rejects empty input %j', (text) => {
  expect(readPastedText(text)).toEqual({ ok: false, reason: 'empty' });
});

it.each(['https://example.com/terms', ' www.example.com/terms\n'])(
  'spots a lone link %j',
  (text) => {
    expect(readPastedText(text)).toEqual({ ok: false, reason: 'link-only' });
  },
);

it('accepts an agreement that starts with a link', () => {
  expect(readPastedText('https://example.com/terms\nYou agree to these terms.').ok).toBe(true);
});
