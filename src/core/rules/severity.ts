import type { Severity } from '../types.ts';

/** Must match the version in docs/severity-methodology.md. */
export const METHODOLOGY_VERSION = '0.2.0';

const LEVELS = ['low', 'medium', 'high'] as const satisfies readonly Severity[];

/**
 * Steps 2 to 4 of the methodology: one step up, one step down, they cancel
 * out, and a High consequence never falls below Medium.
 */
export function rate(start: Severity, raised: boolean, lowered: boolean): Severity {
  const change = Number(raised) - Number(lowered);
  const level = LEVELS.indexOf(start) + change;
  return LEVELS[Math.min(Math.max(level, 0), LEVELS.length - 1)] ?? start;
}
