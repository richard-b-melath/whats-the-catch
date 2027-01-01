import { quoteAt } from '../core/evidence/verify.ts';
import { ruleTitle } from '../core/rules/rules.ts';
import { SEVERITY_LABELS } from '../features/report/labels.ts';
import type { ScanResult } from './useScan.ts';

/** The result as plain text, for pasting into a message or notes. */
export function shareText({ page, sections, document, groups, summary }: ScanResult): string {
  const dangers = groups.flatMap(({ ruleId, severity, findings: [main] }) => {
    const span = main?.evidence[0];
    const quote = span && quoteAt(document, span)?.replace(/\s+/g, ' ').trim();
    return main
      ? [
          `${SEVERITY_LABELS[severity]}: ${ruleTitle(ruleId)}\n${main.explanation}${quote ? `\n“${quote}”` : ''}`,
        ]
      : [];
  });
  return [
    `${sections.map(({ title }) => title).join(', ')}\n${page.address}`,
    ...(summary === undefined ? [] : [`In short (written by AI, can be wrong)\n${summary}`]),
    dangers.length > 0
      ? `What to watch out for\n\n${dangers.join('\n\n')}`
      : 'No known risky wording was found. That doesn’t mean the agreement is safe.',
    'Checked with What’s the Catch? This is information, not legal advice.',
  ].join('\n\n');
}
