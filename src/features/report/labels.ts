import type { RiskCategory, Severity } from '../../core/types.ts';

export const CATEGORY_LABELS: Record<RiskCategory, string> = {
  privacy: 'Privacy',
  financial: 'Prices and fees',
  'auto-renewal': 'Automatic renewal',
  'cancellation-refunds': 'Cancellation and refunds',
  'content-licence': 'Your content',
  liability: 'Liability',
  'dispute-resolution': 'Disputes',
  termination: 'Account closure',
  'unilateral-changes': 'Changes to the agreement',
  'consumer-rights': 'Consumer rights',
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};
