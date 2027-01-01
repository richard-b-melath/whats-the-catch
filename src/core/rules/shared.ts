import type { Adjustment } from './types.ts';

export const NEGATED = /\b(?:not|never|no longer|cannot|neither|nor)\b|n't\b/i;
export const EXCEPTION = /\b(?:except|unless|other than|apart from)\b/i;

/** "You may not ...", "You agree not to ...": a duty on the reader, not a company power. */
export const READER_MUST_NOT =
  /^\W*(?:\(?\w{1,4}[.)]\s*)?(?:you|users?)\s+(?:may|must|shall|will|can|agree)\s?(?:not\b|that you will not)/i;

/** "You have the right to cancel ...": the reader's own right to leave. */
export const READER_CAN_LEAVE =
  /\byou (?:\w+ )?(?:are entitled|have (?:the|a) right) to (?:cancel|close|deactivate|delete|end|leave|terminate|withdraw)\b|\b(?:want|wish|like) to (?:cancel|close|deactivate|delete|end|terminate)\b/i;

/** A company power, as opposed to something that merely happens. */
export const POWER =
  /\b(?:may|might|can|will|could|must|reserves?|right to|entitled|decide|necessary|won't)\b|'ll\b|\bby (?:\w+ or )?us\b/i;

export const ANY_TIME: Adjustment = {
  pattern: /\bat any time\b(?!,? if\b)|\b(?:any|no|any or no) reason\b|\bwith or without cause\b/i,
  reason: 'it can be used at any time or for any reason',
};
export const DISCRETION: Adjustment = {
  pattern: /\b(?:sole|absolute|our|its) (?:and absolute )?discretion\b/i,
  reason: "it is left to the company's discretion",
};
export const NO_NOTICE: Adjustment = {
  pattern:
    /\bwon't provide (?:any )?notice\b|\bwithout (?:\w+ ){0,2}(?:notice|notification|notifying|warning)\b|\b(?:with or without|no) (?:prior )?notice\b/i,
  reason: 'it can happen without notice',
};
export const LASTING: Adjustment = {
  pattern: /\bperpetual|\birrevocabl|\bnot\b.{0,30}\brevoke\b|\bindefinitely\b/i,
  reason: 'it is permanent or has no end date',
};
/** Opting out of arbitration itself, not only of a later change or of mass claims. */
export const ARBITRATION_OPT_OUT: Adjustment = {
  pattern:
    /^(?![^]*\b(?:mediation|mass arbitration|material change)\b)[^]*\b(?:opt[- ]?out|decline|reject)\b[^]{0,200}\bwithin (?:thirty|sixty|\d+)\b[^.]{0,10}days\b/i,
  reason: 'you can opt out within a stated time',
};
/** The same right in a separate clause, which must name arbitration and be the reader's. */
export const LINKED_ARBITRATION_OPT_OUT: Adjustment = {
  pattern:
    /^(?![^]*\b(?:mediation|mass arbitration|material change)\b)(?=[^]*\barbitrat)[^]*\byou (?:can|may|have the right to)\b[^.]{0,40}\b(?:opt[- ]?out|decline|reject)\b[^]{0,250}\bwithin (?:thirty|sixty|\d+)\b[^.]{0,10}days\b/i,
  reason: 'a separate clause lets you opt out of arbitration within a stated time',
};
export const SENSITIVE: Adjustment = {
  pattern:
    /\blocation\b|\bcontacts\b|\bcontact list\b|\bhealth\b|\bbiometric|\bchildren|\bprivate messages\b|\bvoice recordings\b/i,
  reason: 'it covers sensitive information',
};
