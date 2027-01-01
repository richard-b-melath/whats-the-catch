import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');
const tokens = new Map(
  [...css.matchAll(/--([\w-]+): light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)/g)].map(
    ([, name, light, dark]) => [name, { light, dark }],
  ),
);

function luminance(hex: string): number {
  const channel = (at: number) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

// WCAG AA: 4.5 for body text, 3 for large text and controls.
const pairs: [string, string, number][] = [
  ['text', 'background', 4.5],
  ['text', 'card-bg', 4.5],
  ['light-text', 'background', 4.5],
  ['light-text', 'card-bg', 4.5],
  ['primary', 'background', 4.5],
  ['primary', 'card-bg', 4.5],
  ['on-primary', 'primary', 4.5],
  ['secondary', 'background', 3],
  ['control', 'background', 3],
  ['card-bg', 'control', 3],
  ['card-bg', 'primary', 3],
  ['high', 'card-bg', 4.5],
  ['medium', 'card-bg', 4.5],
  ['low', 'card-bg', 4.5],
  ['text', 'quote-bg', 4.5],
];

describe.each(['light', 'dark'] as const)('%s theme contrast', (theme) => {
  it.each(pairs)('%s on %s is at least %d:1', (foreground, background, minimum) => {
    const front = tokens.get(foreground)?.[theme];
    const back = tokens.get(background)?.[theme];
    if (!front || !back) throw new Error(`Missing token: ${foreground} or ${background}`);
    expect(contrast(front, back)).toBeGreaterThanOrEqual(minimum);
  });
});
