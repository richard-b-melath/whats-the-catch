/** A cookie pop-up as it stands on the page. */
export interface CookieBanner {
  text: string;
  buttons: string[];
}

export type CookieUse = 'ads' | 'profile' | 'partners' | 'statistics' | 'abroad';

export interface BannerFacts {
  uses: { use: CookieUse; title: string; quote: string }[];
  /** The label of the button that refuses, as the page writes it. */
  refuse: string | undefined;
  /** The button that leads to more choices. */
  options: string | undefined;
}

// English and German wording.
const USES: readonly [CookieUse, string, RegExp][] = [
  ['ads', 'Shows you targeted ads', /\badvertis|\bads\b|\bmarketing\b|\bwerbung|\bwerbe/i],
  [
    'profile',
    'Builds a profile of you',
    /\bprofil(?:e|es|ing)?\b|\btrack(?:s|ing)?\b|\bnutzungsprofil|\bnutzerprofil/i,
  ],
  [
    'partners',
    'Shares with other companies',
    /\b(?:our|\d+) (?:\w+ )?(?:partners|vendors)\b|\bthird[- ]part(?:y|ies)\b|\b(?:unsere|\d+) partner|\bdrittanbieter|\bdritte\b/i,
  ],
  ['statistics', 'Measures what you do', /\bstatistic|\banalytic|\bmeasure|\bstatisti|\banalyse/i],
  [
    'abroad',
    'Can send data abroad',
    /\bthird countr|\boutside (?:of )?the (?:EU|EEA|European)|\b(?:to|in) the (?:USA|US|United States)\b|\bdrittl[aä]nd|\bin den USA\b/i,
  ],
];

/** "We do not use cookies for advertising." */
const DENIED = /\b(?:do not|don't|never|without|no|kein\w*|nicht)\b/i;

const REFUSE =
  /\b(?:reject|refuse|decline|deny|disagree)\b|\b(?:only|just)\b.{0,25}\b(?:necessary|essential|required)\b|\b(?:necessary|essential|required)\b.{0,20}\bonly\b|\bwithout (?:accepting|consent)|\bablehnen\b|\bnur\b.{0,25}\b(?:notwendig|erforderlich|essen[tz]iell)|\bohne (?:einwilligung|zustimmung)/i;
const OPTIONS =
  /\b(?:options|settings|preferences|customi[sz]e|manage|choices|einstellungen|optionen|auswahl|anpassen)\b/i;

/** What a pop-up says about its cookies. Every quote is a sentence of its text. */
export function readBanner({ text, buttons }: CookieBanner): BannerFacts {
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 25);
  return {
    uses: USES.flatMap(([use, title, pattern]) => {
      const quote = sentences.find((sentence) => pattern.test(sentence) && !DENIED.test(sentence));
      return quote ? [{ use, title, quote }] : [];
    }),
    refuse: buttons.find((label) => REFUSE.test(label)),
    options: buttons.find((label) => OPTIONS.test(label) && !REFUSE.test(label)),
  };
}
