// Compares the rules with the labels.
// Usage: node evaluation/score.mjs [--errors] [--held-out | --follow-up | --german | --german-follow-up | id ...]
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { analyze } from '../src/core/analyze.ts';
import { RISK_CATEGORIES } from '../src/core/schemas.ts';

const here = import.meta.dirname;
const read = (name) => JSON.parse(readFileSync(join(here, name), 'utf8'));
const { documents } = read('labels.json');
const manifest = read('manifest.json');
const args = process.argv.slice(2);
const showErrors = args.includes('--errors');
const set =
  ['held-out', 'follow-up', 'german-follow-up', 'german'].find((name) =>
    args.includes(`--${name}`),
  ) ?? 'development';
const wanted = args.filter((arg) => !arg.startsWith('--'));
const totals = Object.fromEntries(
  RISK_CATEGORIES.map((category) => [category, { found: 0, missed: 0, wrong: 0, optional: 0 }]),
);
const levels = [];

for (const [id, { labelledUntil, sections = [[0, labelledUntil]], categories }] of Object.entries(
  documents,
)) {
  if (wanted.length > 0 ? !wanted.includes(id) : manifest[id].set !== set) continue;
  const text = readFileSync(join(here, 'texts', `${id}.txt`), 'utf8');
  if (createHash('sha256').update(text).digest('hex') !== manifest[id].sha256) {
    throw new Error(`${id} has changed since it was labelled`);
  }
  const { clauses, findings } = analyze({ source: 'paste', text });
  const clauseAt = (position) =>
    clauses.find(({ span }) => position >= span.start && position < span.end);
  const spanOf = new Map(clauses.map((clause) => [clause.id, clause.span]));
  // Long agreements were labelled only in fixed sections.
  const scoped = findings.filter(({ clauseId }) => {
    const { start } = spanOf.get(clauseId);
    return sections.some(([from, to]) => start >= from && start < to);
  });
  const report = (kind, category, { start, end }) => {
    if (!showErrors) return;
    console.log(
      `${kind} ${id} ${category}: ${text.slice(start, end).replace(/\s+/g, ' ').slice(0, 260)}`,
    );
  };

  for (const category of RISK_CATEGORIES) {
    const label = categories[category] ?? { required: [], optional: [] };
    const required = new Set(label.required.map((position) => clauseAt(position).id));
    const optional = new Set(label.optional.map((position) => clauseAt(position).id));
    const flagged = new Map();
    for (const finding of scoped) {
      if (finding.category === category) flagged.set(finding.clauseId, finding);
    }
    for (const clauseId of required) {
      if (flagged.has(clauseId)) totals[category].found += 1;
      else {
        totals[category].missed += 1;
        report('MISSED', category, spanOf.get(clauseId));
      }
    }
    for (const [clauseId, finding] of flagged) {
      if (required.has(clauseId)) continue;
      if (optional.has(clauseId)) totals[category].optional += 1;
      else {
        totals[category].wrong += 1;
        report(`WRONG (${finding.ruleId})`, category, finding.evidence.at(-1));
      }
    }
  }
  const worst = { high: new Set(), medium: new Set(), low: new Set() };
  for (const finding of scoped) worst[finding.severity].add(finding.ruleId);
  levels.push([id, scoped.length, [...worst.high].join(', ') || 'none']);
}

const percent = (part, whole) => (whole === 0 ? 'n/a' : `${Math.round((100 * part) / whole)}%`);
const sum = { found: 0, missed: 0, wrong: 0, optional: 0 };
console.log('category               labelled found missed false+ optional precision recall');
const row = (name, { found, missed, wrong, optional }) => {
  console.log(
    name.padEnd(22),
    ...[found + missed, found, missed, wrong, optional].map((n) => String(n).padStart(6)),
    percent(found, found + wrong).padStart(9),
    percent(found, found + missed).padStart(8),
  );
};
for (const [category, total] of Object.entries(totals)) {
  row(category, total);
  for (const key of Object.keys(sum)) sum[key] += total[key];
}
row('ALL', sum);
console.log('\nHigh-severity rules triggered per document');
for (const [id, count, high] of levels)
  console.log(`${id.padEnd(18)} ${count} findings; high: ${high}`);
