const SIGNS = [
  /\b(?:these|this) (?:terms|agreement|policy)\b/i,
  /\byou agree\b|\bby (?:using|accessing)\b/i,
  /\bliab(?:le|ility)\b/i,
  /\bpersonal (?:data|information)\b/i,
  /\bterminat(?:e|ion)\b|\bsuspend\b/i,
  /\barbitration\b|\bgoverning law\b|\bjurisdiction\b/i,
  /\bwarrant(?:y|ies)\b/i,
  /\bthird part(?:y|ies)\b/i,
  /\bconsent\b/i,
  /\bsubscription\b|\brefunds?\b/i,
];

const GERMAN_SIGNS = [
  /\bdiese\w* (?:\w+ )?(?:\w*bedingungen|agb|vereinbarung|richtlinie|datenschutz\w*)/i,
  /\bagb\b|geschäftsbedingungen\b|nutzungsbedingungen\b/i,
  /einverstanden\b|\bstimm(?:en|st|t)\b[^.]{0,40}\bzu\b|\bdurch die nutzung\b/i,
  /haft(?:et|en|ung)\b/i,
  /\bpersonenbezogen|\bdatenschutz/i,
  /kündig|\bsperr(?:en|ung)\b/i,
  /\bgerichtsstand\b|anwendbares recht\b|\brecht der bundesrepublik\b|schiedsgericht/i,
  /gewährleistung|\bgewähr\b/i,
  /\bdritte[rn]?\b|\bdrittanbieter/i,
  /\beinwilligung\b|widerruf/i,
  /\bvertrag|\babonnement|erstattung\b/i,
];

const GERMAN_COOKIE_SIGNS = [
  /\b(?:wir|partner|website|webseite|seite)\b[^.]{0,40}\b(?:verwende[nt]|nutz(?:en|t)|setz(?:en|t))\b[^.]{0,60}\bcookies\b/i,
  /\b(?:notwendige|essenzielle|funktionale|technische|werbe|marketing|analyse|statistik|session|drittanbieter)[- ]?cookies\b/i,
  /\bcookie-?(?:richtlinien?|hinweise?|erklärung|einstellungen)\b/i,
  /\bcookies\b[^.]{0,60}(?:löschen|blockieren|ablehnen|deaktivieren|verwalten)\b/i,
  /\bcookies sind\b/i,
];

const COOKIE_SIGNS = [
  /\b(?:we|our partners|third part(?:y|ies)|this (?:site|website)) (?:\w+ )?(?:use|set|place)s?\b[^.]{0,60}\bcookies\b/i,
  /\b(?:essential|necessary|functional|performance|analytics|advertising|targeting|third[- ]party|session|persistent) cookies\b/i,
  /\bcookies? (?:policy|notice|statement)\b|\babout cookies\b/i,
  /\b(?:block|disable|delete|manage|reject|refuse|control)\b[^.]{0,40}\bcookies\b/i,
  /\bcookies (?:are|is a)\b[^.]{0,40}\b(?:files?|text|data)\b/i,
];

const count = (signs: readonly RegExp[], text: string) =>
  signs.filter((sign) => sign.test(text)).length;

/** A rough check, so that ordinary pages aren't presented as agreements. */
export const looksLikeAgreement = (text: string): boolean =>
  text.length > 400 &&
  (count(SIGNS, text) >= 4 ||
    count(GERMAN_SIGNS, text) >= 5 ||
    count(COOKIE_SIGNS, text) >= 3 ||
    count(GERMAN_COOKIE_SIGNS, text) >= 3);
