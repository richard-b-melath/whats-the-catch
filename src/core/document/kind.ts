export type AgreementKind = 'terms' | 'privacy' | 'cookies';

export const KINDS: readonly AgreementKind[] = ['terms', 'privacy', 'cookies'];

/** Reads the kind from a link's label or a page's title. */
export function kindOf(label: string): AgreementKind | undefined {
  if (/\bcookies?\b/i.test(label)) return 'cookies';
  if (/\bprivacy\b|\bdata (?:policy|protection)\b|\bdatenschutz/i.test(label)) return 'privacy';
  if (/\b(?:terms|conditions|agreement|eula|tos|agb)\b|bedingungen\b/i.test(label)) return 'terms';
  return undefined;
}

/** "policy.example.com" and "www.example.com" belong together, and so do "a.example.co.uk" names. */
function siteOf(host: string): string {
  const parts = host.split('.');
  const size = (parts.at(-2)?.length ?? 0) <= 3 && parts.length > 2 ? 3 : 2;
  return parts.slice(-size).join('.');
}

const FULL_NAME =
  /\b(?:policy|notice|statement|terms (?:of|and|&)|conditions|agreement)\b|erklärung\b|bedingungen\b|richtlinie\b/i;

/**
 * At most one link for each kind that isn't covered yet. Links to other companies, such as
 * the ones a captcha adds, are left out.
 */
export function relatedLinks<Link extends { text: string; url: string }>(
  links: readonly Link[],
  host: string,
  covered: readonly (AgreementKind | undefined)[] = [],
): Link[] {
  const own = links.filter(({ url }) => siteOf(new URL(url).hostname) === siteOf(host));
  return KINDS.filter((kind) => !covered.includes(kind)).flatMap((kind) => {
    const matching = own.filter(({ text }) => kindOf(text) === kind);
    const best = matching.find(({ text }) => FULL_NAME.test(text)) ?? matching[0];
    return best ? [best] : [];
  });
}
