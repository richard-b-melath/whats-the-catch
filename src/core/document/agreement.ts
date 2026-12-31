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

/** A rough check, so that ordinary pages aren't presented as agreements. */
export const looksLikeAgreement = (text: string): boolean =>
  text.length > 400 && SIGNS.filter((sign) => sign.test(text)).length >= 4;
