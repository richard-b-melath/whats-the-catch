import type { FindingGroup } from '../core/rules/group.ts';
import type { RiskCategory } from '../core/types.ts';

export type Topic = 'money' | 'data' | 'content' | 'account' | 'disputes' | 'damage';

const TOPIC_OF: Record<RiskCategory, Topic> = {
  financial: 'money',
  'auto-renewal': 'money',
  'cancellation-refunds': 'money',
  privacy: 'data',
  'content-licence': 'content',
  termination: 'account',
  'unilateral-changes': 'account',
  'dispute-resolution': 'disputes',
  'consumer-rights': 'disputes',
  liability: 'damage',
};

export const TOPICS: readonly [Topic, string][] = [
  ['money', 'Your money'],
  ['data', 'Your data'],
  ['content', 'Your content'],
  ['account', 'Your account'],
  ['disputes', 'Your rights'],
  ['damage', 'Your losses'],
];

export const topicOf = ({ findings: [main] }: FindingGroup): Topic | undefined =>
  main && TOPIC_OF[main.category];

const SHAPES: Record<Topic, string[]> = {
  money: ['M4 7.5h16v11H4z', 'M4 11h16', 'M7.5 15.2h3'],
  data: [
    'M2.8 12S6.2 6 12 6s9.2 6 9.2 6-3.4 6-9.2 6-9.2-6-9.2-6z',
    'M12 9.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z',
  ],
  content: ['M4 5.5h16v13H4z', 'm4.5 16.5 4.7-4.7 3.6 3.6 2.4-2.4 4.3 4.1', 'M15.5 9.2h.01'],
  account: [
    'M12 4.5a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z',
    'M5 19.5c.6-3.6 3.4-5.2 7-5.2s6.4 1.6 7 5.2',
  ],
  disputes: ['M12 4.5v15M8 19.5h8M5.5 7.5h13', 'm5.5 7.5-2.7 6h5.4z', 'm18.5 7.5-2.7 6h5.4z'],
  damage: [
    'M12 4.5C7.2 4.5 3.7 8 3.3 12.5h17.4C20.3 8 16.8 4.5 12 4.5z',
    'M12 12.5v5a2 2 0 0 0 4 0',
    'M12 3v1.5',
  ],
};

export function TopicIcon({ topic }: { topic: Topic }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {SHAPES[topic].map((shape) => (
        <path key={shape} d={shape} />
      ))}
    </svg>
  );
}
