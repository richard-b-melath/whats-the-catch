import { expect, it } from 'vitest';
import { readBanner } from './cookies.ts';

it('lists what a pop-up asks for, with its own words', () => {
  const text =
    'We and our partners use cookies to show personalised advertising. We create visit profiles from other sources.';
  const { uses, refuse, options } = readBanner({
    text,
    buttons: ['More options', 'Allow only necessary', 'Allow all'],
  });
  expect(uses.map(({ use }) => use)).toEqual(['ads', 'profile', 'partners']);
  for (const { quote } of uses) expect(text).toContain(quote);
  expect(refuse).toBe('Allow only necessary');
  expect(options).toBe('More options');
});

it('understands German pop-ups', () => {
  const { uses, refuse } = readBanner({
    text: 'Wir und unsere Partner nutzen Cookies für personalisierte Werbung auf dieser Seite.',
    buttons: ['Alle akzeptieren', 'Nur notwendige Cookies'],
  });
  expect(uses.map(({ use }) => use)).toEqual(['ads', 'partners']);
  expect(refuse).toBe('Nur notwendige Cookies');
});

it('does not turn a denial around or invent a refuse button', () => {
  const { uses, refuse } = readBanner({
    text: 'We do not use cookies for advertising on this website.',
    buttons: ['OK'],
  });
  expect(uses).toEqual([]);
  expect(refuse).toBeUndefined();
});
