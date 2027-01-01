import { z } from '../zod.ts';

const MAX_LENGTH = 900;
const answerSchema = z.strictObject({ explanation: z.string().trim().min(20).max(MAX_LENGTH) });

export type CheckedExplanation =
  | { ok: true; text: string }
  | {
      ok: false;
      reason: 'format' | 'quote' | 'number' | 'added' | 'reversed' | 'verdict' | 'link';
    };

const WORDS = [
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen',
  'sixteen seventeen eighteen nineteen twenty',
]
  .join(' ')
  .split(' ');
const TENS = ['thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const NUMBER_WORDS = new Map<string, string>([
  ...WORDS.map((word, value): [string, string] => [word, value.toString()]),
  ...TENS.map((word, index): [string, string] => [word, ((index + 3) * 10).toString()]),
  ['hundred', '100'],
  ['thousand', '1000'],
  ...'zwei drei vier fünf sechs sieben acht neun zehn elf zwölf'
    .split(' ')
    .map((word, index): [string, string] => [word, (index + 2).toString()]),
  ['vierzehn', '14'],
  ['dreißig', '30'],
]);

const normalise = (text: string) =>
  text
    .replace(/[\u2018\u2019\u02BC]/gu, "'")
    .replace(/[\u201C\u201D\u00AB\u00BB]/gu, '"')
    .replace(/\s+/gu, ' ')
    .toLowerCase();

function numbersIn(text: string): Set<string> {
  const found = new Set<string>();
  for (const [digits] of text.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
    found.add(Number(digits.replaceAll(',', '')).toString());
  }
  // German writes 1.000 and 1,50. Both readings count, because only the clause can contain them.
  for (const [digits] of text.matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+,\d{1,2}(?!\d)/g)) {
    found.add(Number(digits.replaceAll('.', '').replace(',', '.')).toString());
  }
  for (const [word] of text.matchAll(/[a-zäöüß]+/g)) {
    // "One" is usually a pronoun, as in "one of them".
    const value = word === 'one' ? undefined : NUMBER_WORDS.get(word);
    if (value) found.add(value);
  }
  return found;
}

const VERDICT =
  /\b(?:safe|harmless|illegal|unlawful|unenforceable|unfair|legally binding|no risk|low risk|high risk|nothing to worry|don't worry|recommend)\b/g;

/** Claims that matter to the reader. The clause must mention the subject too. */
const SUBJECTS: [said: RegExp, source: RegExp][] = [
  [
    /\bany ?time\b/,
    /\bany ?time\b|\bdiscretion|\bany reason|\bwithout (?:\w+ )?(?:notice|reason|cause)|jederzeit|ermessen/,
  ],
  [
    /\bnotice\b|\bnotif|\bwarn/,
    /\bnotice|\bnotif|\bwarn|\binform|\bemail|\btell|\bmitteil|\bbenachricht|ankündig|\bhinweis|\be-mail|textform/,
  ],
  [
    /\breasons?\b/,
    /\breason|\bcause\b|\bdiscretion|\bbecause\b|\bif\b|\bgrund\b|\bgründe|\bermessen|\bwenn\b|\bfalls\b|\bsofern\b/,
  ],
  [
    /\bpermission\b|\bconsent\b/,
    /\bpermi|\bconsent|\bapproval|\bagree|\bauthori|\bgrant|\blicen|zustimm|einwillig|einverstanden|erlaub|genehmig|lizenz|recht ein\b/,
  ],
  [/\brefund/, /\brefund|\bcredits?\b|\breimburs|\bnon-?refundable|erstatt|rückzahl|guthaben/],
  [/\barbitrat/, /\barbitrat|schiedsgericht|schiedsverfahren/],
  [/\bjury\b/, /\bjury\b/],
  [/\bcancel/, /\bcancel|\bterminat|\bunsubscri|\bend (?:your|the)\b|kündig|\bbeend|widerruf/],
  [/\bcourts?\b/, /\bcourt|\bjudicial|\blitigat|\blawsuit|\barbitrat|gericht/],
  [
    /\bforever\b|\bpermanent/,
    /\bperpetual|\birrevocabl|\bpermanent|\bindefinite|\bforever|unwiderruflich|unbefristet|dauerhaft|unbegrenzt/,
  ],
  [/\bsell(?:s|ing)?\b|\bsold\b/, /\bsell|\bsold\b|\bsale\b|verkauf/],
];

/** Things companies do. "You can suspend your account" usually means the roles were swapped. */
const COMPANY_ACTIONS =
  /\byou (?:can|may) (suspend|terminate|close|change|increase|raise|sell|charge|remove|block)\b/g;

/** Liability limits protect the company, so this usually swaps the roles as well. */
const READER_NOT_LIABLE =
  /\byou (?:are|will|would|can) ?not (?:be )?(?:held )?(?:responsible|liable)\b|\byou (?:aren't|won't be) (?:held )?(?:responsible|liable)\b/;

/**
 * Rejects an AI answer that quotes, counts or judges beyond the clause. It
 * cannot prove that the rest is right, so the page always says so.
 */
export function checkExplanation(answer: string, clause: string): CheckedExplanation {
  let json: unknown;
  try {
    json = JSON.parse(answer);
  } catch {
    return { ok: false, reason: 'format' };
  }
  const parsed = answerSchema.safeParse(json);
  if (!parsed.success) return { ok: false, reason: 'format' };

  const text = parsed.data.explanation;
  const said = normalise(text);
  const source = normalise(clause);
  if (/https?:|www\.|\S@\S|[<>]/.test(said)) return { ok: false, reason: 'link' };
  for (const [, quote = ''] of said.matchAll(/"([^"]*)"/g)) {
    if (!source.includes(quote.replace(/[.,;:]$/, '').trim()))
      return { ok: false, reason: 'quote' };
  }
  const known = numbersIn(source);
  // "One" in the clause may be written as 1 in the answer.
  if (/\bone\b|\bein(?:e[mnrs]?)?\b/.test(source)) known.add('1');
  for (const value of numbersIn(said)) {
    if (!known.has(value)) return { ok: false, reason: 'number' };
  }
  if (SUBJECTS.some(([claim, support]) => claim.test(said) && !support.test(source))) {
    return { ok: false, reason: 'added' };
  }
  if (READER_NOT_LIABLE.test(said) && !READER_NOT_LIABLE.test(source)) {
    return { ok: false, reason: 'reversed' };
  }
  for (const [, action = ''] of said.matchAll(COMPANY_ACTIONS)) {
    if (!new RegExp(`\\byou (?:can|may) (?:\\w+ or )?${action}\\b`).test(source)) {
      return { ok: false, reason: 'reversed' };
    }
  }
  for (const [word] of said.matchAll(VERDICT)) {
    if (!source.includes(word)) return { ok: false, reason: 'verdict' };
  }
  return { ok: true, text };
}
