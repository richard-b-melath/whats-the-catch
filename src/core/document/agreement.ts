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

const COOKIE_SIGNS = [
  /\b(?:we|our partners|third part(?:y|ies)|this (?:site|website)) (?:\w+ )?(?:use|set|place)s?\b[^.]{0,60}\bcookies\b/i,
  /\b(?:essential|necessary|functional|performance|analytics|advertising|targeting|third[- ]party|session|persistent) cookies\b/i,
  /\bcookies? (?:policy|notice|statement)\b|\babout cookies\b/i,
  /\b(?:block|disable|delete|manage|reject|refuse|control)\b[^.]{0,40}\bcookies\b/i,
  /\bcookies (?:are|is a)\b[^.]{0,40}\b(?:files?|text|data)\b/i,
];

/** A rough check, so that ordinary pages aren't presented as agreements. */
export const looksLikeAgreement = (text: string): boolean =>
  text.length > 400 &&
  (SIGNS.filter((sign) => sign.test(text)).length >= 4 ||
    COOKIE_SIGNS.filter((sign) => sign.test(text)).length >= 3);
