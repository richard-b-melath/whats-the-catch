// Prints the AI summary for saved agreements. Usage: node evaluation/try-ai.mjs <model> <id ...>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { analyze } from '../src/core/analyze.ts';
import { groupFindings } from '../src/core/rules/group.ts';
import * as summary from '../src/core/summary/summary.ts';
import { createOllama } from '../src/providers/ollama.ts';

const [model, ...ids] = process.argv.slice(2);
const ollama = createOllama();
const { signal } = new AbortController();
for (const id of ids) {
  const text = readFileSync(join(import.meta.dirname, 'texts', `${id}.txt`), 'utf8');
  const document = { source: 'paste', text };
  const report = analyze(document);
  const read = summary.createPointReader(document, report);
  const parts = summary.splitIntoParts(text, report.clauses);
  const started = performance.now();
  let points = [];
  let offered = 0;
  for (const part of parts) {
    const answer = await ollama.ask(summary.partPrompt(text, part), model, signal);
    offered += (answer.match(/"quote"/g) ?? []).length;
    points = read(answer);
  }
  const seconds = Math.round((performance.now() - started) / 1000);
  console.log(`\n${id}: ${text.length} characters, ${parts.length} parts, ${seconds} s`);
  console.log(`points offered ${offered}, kept ${points.length}`);
  for (const { meaning, span } of points) {
    console.log(`- ${meaning}\n    < ${text.slice(span.start, span.end).slice(0, 220)}`);
  }
  const request = summary.summaryRequest(document, groupFindings(report.findings), points);
  if (!request) continue;
  const answer = await ollama.ask(request.prompt, model, signal);
  console.log('SUMMARY', summary.readSummary(answer, request) ?? `HIDDEN ${answer}`);
}
