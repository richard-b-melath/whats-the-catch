import {
  ANY_TIME,
  ARBITRATION_OPT_OUT,
  DISCRETION,
  LASTING,
  LINKED_ARBITRATION_OPT_OUT,
  NO_NOTICE,
  POWER,
  READER_CAN_LEAVE,
  READER_MUST_NOT,
  SENSITIVE,
} from './shared.ts';
import type { Rule } from './types.ts';

const PERSONAL_DATA =
  /\b(?:personal|your|user|usage|customer)(?: \w+)? (?:information|data)\b|\binformation about you\b|\bdata (?:about|regarding) your\b|\byour (?:activit|visits|usage|location|contact)|\bpersonal(?:ly identifiable)? (?:information|data)\b|\b(?:shar\w+|disclos\w+) (?:information|data) (?:with|to)\b/i;
const NOT_SELLING =
  /(?:\b(?:not|never|neither|nor)\b|n't\b)[^.;]{0,80}\b(?:sell|sale|share|disclose|rent|provide|use)/i;
const BROAD_USE =
  /\badvertis|\bpromot|\bmarketing\b|\btrain|\bmachine learning\b|\bartificial intelligence\b|\bAI\b|\bsyndicat|\bany (?:purpose|manner|media|medium)\b|\ball media\b|\bcommercial|\bderivative works\b.*\birrevocable\b|\birrevocable\b.*\bderivative works\b|\bfreely\b|\bCreative Commons\b/i;
const CONTENT = /\b(?:content|submissions?|materials?|inputs?|photos?|posts?|text|stuff|works?)\b/i;
const GIVES_LICENCE =
  /\b(?:you|users?)\b[^.]{0,120}\b(?:grant|give)s?\b(?! you\b)[^.]{0,250}\b(?:licen[cs]e|rights?|permissions?)\b|\bagree to licen[cs]e\b|\bnot\b[^.]{0,40}\brevoke\b[^.]{0,80}\blicen[cs]e/i;
const LICENCE_TO_READER = /\bgrants?(?: to)? you\b|\bgive you\b|\bgrants? (?:all|the rights to)\b/i;
const FEEDBACK_ONLY = /\bfeedback\b|\bsuggestions\b/i;
const LICENCE_TEXT = {
  category: 'content-licence',
  impact:
    'You keep ownership, but the company can use your content within the terms of the licence.',
} as const;

export const RULES: readonly Rule[] = [
  {
    id: 'privacy.sale',
    category: 'privacy',
    title: 'Sells personal data',
    match: [/\b(?:sell|sells|selling|sold|sale of)\b/i],
    require: [PERSONAL_DATA],
    exclude: [READER_MUST_NOT, /\byou may not\b/i, /\bopt[- ]?out\b.{0,20}\bright\b/i],
    start: 'high',
    startReason: 'you can lose control of your personal data for good',
    raise: [],
    lower: [
      {
        pattern: /\bopt(?:ing)?[- ]?out of (?:the |this |any )?(?:sale|selling)\b/i,
        reason: 'the clause gives you a way to opt out of the sale',
      },
    ],
    explanation: 'The company says it sells personal data, or keeps the right to.',
    impact: 'Other companies could buy your data and use it for their own purposes.',
    nextStep: 'Look for a "Do not sell my information" link or a privacy setting, and use it.',
  },
  {
    id: 'privacy.sharing',
    category: 'privacy',
    title: 'Shares personal data with others',
    match: [
      /\b(?:shar(?:e|es|ed|ing)|disclos(?:e|es|ed|ing)|provid(?:e|es|ing)|transfer(?:s|red)?)\b[^.]{0,220}\b(?:advertis\w+|marketing|(?:business|commercial|trusted|marketing|advertising) partners|partners|third[- ]part(?:y|ies)|other companies|data brokers|the organi[sz]ation)\b/i,
      /\b(?:advertis\w+|partners|third[- ]part(?:y|ies)|companies)\b[^.]{0,160}\b(?:collects?|uses?|track|receive)\b[^.]{0,160}\b(?:advertis|marketing|own purposes|market research)/i,
    ],
    require: [PERSONAL_DATA],
    exclude: [
      READER_MUST_NOT,
      /\b(?:you|your administrators?|teachers?) (?:may|can)\b[^.]{0,40}\b(?:share|disclose|see)/i,
      /\b(?:help us|on our behalf|for us|vendors?|required by law|to comply with|legal (?:requests?|obligations?)|not permitted to|on its behalf|export the)\b/i,
      /\brights? (?:in relation|to)\b|\bopt out of the sharing\b|\bknow what\b/i,
      /\bwebsites?\b[^.]{0,80}\byou (?:visit|click)/i,
      /\bde-?identified\b|\baggregated?\b|\banonym/i,
    ],
    start: 'medium',
    startReason: 'your personal data can reach others who use it for their own purposes',
    raise: [SENSITIVE],
    lower: [
      {
        pattern:
          /\bopt[- ]?out of (?:this sharing|such sharing|the sharing|receiving personali[sz]ed)\b/i,
        reason: 'the clause gives you a way to opt out of this sharing',
      },
    ],
    explanation: 'Your personal data can be shared with, or collected by, other companies.',
    impact: 'Advertisers or partners could build a profile of you or contact you.',
    nextStep: 'Check the privacy settings for advertising and data-sharing choices.',
  },
  {
    id: 'privacy.retention',
    category: 'privacy',
    title: 'Keeps data after you leave',
    match: [
      /\b(?:retain|keep|store)s?\b[^.]{0,120}\b(?:information|data)\b[^.]{0,200}\b(?:longer|indefinitely|as (?:long as )?(?:necessary|needed|required)|as long as we need|after (?:you|your|the)\b)/i,
    ],
    exclude: [
      READER_MUST_NOT,
      /\b(?:not|n't)\b (?:retain|keep|store)/i,
      /\bIP address\b/i,
      /\banonym/i,
    ],
    start: 'low',
    startReason: 'keeping some records after an account closes is common',
    raise: [LASTING, SENSITIVE],
    lower: [],
    explanation: 'Some of your data can be kept after you stop using the service.',
    impact: 'Deleting your account may not delete everything about you straight away.',
    nextStep: 'If this matters to you, ask the company to delete your data when you leave.',
  },
  {
    id: 'financial.price-change',
    category: 'financial',
    title: 'Can change the price',
    match: [
      /\b(?:chang|increas|modif|adjust|rais)\w*\b[^.]{0,80}\b(?:prices?|pricing|fees?(?!-)|charges|interest rates?)\b/i,
      /\b(?:prices?|pricing|fees?)\b[^.]{0,60}\b(?:changes?|increase|adjust)/i,
      /\bamounts? you(?:'re| are|'ll be| will be)? (?:charged|billed|pay)\b[^.]{0,60}\b(?:may|can|could) (?:change|go up|increase)\b/i,
    ],
    require: [/\b(?:may|can|reserves?|right to|subject to change|from time to time)\b/i],
    exclude: [
      READER_MUST_NOT,
      /\bliable\b|\bliability\b|\bamend these\b|\barbitrat/i,
      /\bnotify\b[^.]{0,60}\bmaterial changes\b/i,
      /\bif you do(?: not|n't) agree\b/i,
    ],
    start: 'medium',
    startReason: 'you could pay more than you planned',
    raise: [NO_NOTICE],
    lower: [
      {
        pattern: /\b(?:unless|until) you (?:expressly |explicitly )?(?:agree|accept|consent)\b/i,
        reason: 'your old price applies until you agree to the new one',
      },
    ],
    explanation: 'The company can change what you pay.',
    impact: 'A later bill could be higher than the price you signed up for.',
    nextStep:
      'Check how much notice you get, and cancel before a new price starts if you disagree.',
  },
  {
    id: 'financial.fees',
    category: 'financial',
    title: 'Can charge extra fees or penalties',
    match: [
      /\bcharge interest\b|\binterest (?:on|at)\b[^.]{0,40}(?:past due|late|overdue|%)/i,
      /\b(?:late|cancellation|early termination|reactivation|restocking|inactivity|administrative) (?:payment )?(?:fees?|charges?)\b/i,
      /\bpenalt(?:y|ies)\b[^.]{0,60}\b(?:pay|charge|fee)/i,
      /\b(?:may|can|will|must)\b[^.]{0,30}\b(?:charged?|pay) (?:you |us )?an? (?:\w+ ){0,2}fee\b/i,
    ],
    exclude: [
      /\b(?:no|not|without)\b[^.]{0,30}\b(?:fees?|charges?|penalt)/i,
      /\barbitrat/i,
      /\bcustomer (?:may|must|shall|will) not\b/i,
    ],
    start: 'medium',
    startReason: 'it can lead to a charge you did not plan for',
    raise: [
      {
        pattern: /^(?![^]*(?:\d\s?%|[$€£]\s?\d|\d+ (?:dollars|euros|pounds)))/i,
        reason: 'the amount is not stated',
      },
    ],
    lower: [
      {
        pattern: /\b(?:up to|no more than|not exceed|maximum of)\b[^.]{0,30}(?:[$€£]\s?\d|\d\s?%)/i,
        reason: 'the amount is capped',
      },
    ],
    explanation: 'Extra fees, interest or penalties can be added to what you owe.',
    impact: 'Paying late, cancelling or leaving an account unused could cost you money.',
    nextStep: 'Find out what triggers the fee and how much it is before you agree.',
  },
  {
    id: 'renewal.automatic',
    category: 'auto-renewal',
    title: 'Renews and charges automatically',
    match: [
      /\bauto(?:matic(?:ally)?)?[- ]renew/i,
      /\brenew(?:s|ed|al)?\b[^.]{0,40}\bautomatic/i,
      /\bautomatically (?:bill|charge)/i,
      /\bautomatically convert\w* (?:in)?to\b[^.]{0,20}\bpaid\b/i,
      /\b(?:continues?|renews?)\b[^.]{0,60}\buntil\b[^.]{0,30}\b(?:cancel|terminat)/i,
      /\bunless you cancel\b[^.]{0,160}\b(?:charge|bill|renew)/i,
      /\b(?:billed|charged)\b[^.]{0,40}\brecurring\b/i,
      /\brecurring (?:payments?|charges?|billing)\b/i,
    ],
    require: [
      /\b(?:subscri\w+|plans?|memberships?|bill(?:ed|ing)?|charged?|paid|payments?|trial)\b/i,
    ],
    exclude: [
      READER_CAN_LEAVE,
      /\bturn(?:ing)? off auto/i,
      /\b(?:not|n't)\b[^.]{0,20}\b(?:auto|renew)/i,
    ],
    start: 'medium',
    startReason: 'you can be charged again without a new decision',
    raise: [
      {
        pattern: /\bthen[- ](?:current|applicable|prevailing)\b/i,
        reason: 'the renewal price can be different',
      },
      {
        pattern:
          /\b(?:[89]|[1-9]\d|thirty|sixty|ninety)\b(?: \(\d+\))? days\b[^.]{0,30}\b(?:before|prior|in advance)/i,
        reason: 'you must cancel more than a week ahead',
      },
    ],
    lower: [
      {
        pattern: /\brefund\b[^.]{0,80}\brenew(?:al|ed)\b[^.]{0,60}\bwithin \d+/i,
        reason: 'you can get a refund after a renewal you did not want',
      },
    ],
    explanation: 'The plan keeps renewing, and charging you, until you cancel.',
    impact: 'You could pay for another period if you forget to cancel.',
    nextStep: 'Set a reminder a few days before the renewal date.',
  },
  {
    id: 'cancellation.non-refundable',
    category: 'cancellation-refunds',
    title: 'Payments are not refunded',
    match: [
      /\bnon-?refundable\b/i,
      /\bno refunds?\b|\brefunds? (?:are|is|will be) (?:not|only)\b/i,
      /(?:\bnot|n't)\b[^.]{0,40}\brefunds?\b/i,
      /\b(?:purchases?|sales?|payments?|charges)\b[^.]{0,40}\b(?:are|is) final\b/i,
    ],
    exclude: [
      /\brefundable deposit\b/i,
      /(?:\bnot|n't)\b[^.]{0,40}\b(?:affect|limit|prevent)\b[^.]{0,40}\brefund/i,
      /\bup to date in order\b/i,
    ],
    start: 'medium',
    startReason: 'you can lose money you have already paid',
    raise: [
      {
        pattern: /\bif (?:we|you or \w+|\w+) (?:suspends?|terminates?|cancels?|discontinues?)\b/i,
        reason: 'it applies even if the company ends the service',
      },
    ],
    lower: [
      {
        pattern:
          /^(?![^]*\b(?:European|EU|UK|United Kingdom|California)\b)[^]*\brefund\b[^.]{0,80}\bwithin \d+ days\b/i,
        reason: 'there is a stated refund window',
      },
    ],
    explanation: 'You will not usually get money back for what you have paid.',
    impact: 'Cancelling early may still cost you the rest of the period.',
    nextStep:
      'Use a free trial or the shortest plan first, and check refund rights where you live.',
  },
  {
    ...LICENCE_TEXT,
    id: 'licence.broad',
    title: 'Wide licence to use your content',
    match: [GIVES_LICENCE],
    require: [CONTENT, BROAD_USE],
    exclude: [
      /\b(?:not|never|n't) (?:grant|give)/i,
      LICENCE_TO_READER,
      FEEDBACK_ONLY,
      /\bopt out\b.{0,40}\bnot collect\b/i,
    ],
    start: 'medium',
    startReason: 'your content can be used for more than running the service',
    raise: [LASTING],
    lower: [
      {
        pattern: /\b(?:ends?|terminates?) when you (?:remove|delete)\b/i,
        reason: 'the licence ends when you delete the content',
      },
      {
        pattern:
          /\bunless\b[^.]{0,20}\byou opt out\b|\byou (?:can|may) opt out\b[^.]{0,60}\bsettings\b/i,
        reason: 'you can opt out in your settings',
      },
    ],
    explanation:
      'You give the company, and sometimes others, permission to use your content beyond simply showing it on the service.',
    nextStep:
      'Think twice before uploading work you sell, private photos or anything confidential.',
  },
  {
    ...LICENCE_TEXT,
    id: 'licence.service',
    title: 'Licence to run the service with your content',
    unless: 'licence.broad',
    match: [GIVES_LICENCE],
    exclude: [
      /\b(?:not|never|n't) (?:grant|give)/i,
      LICENCE_TO_READER,
      FEEDBACK_ONLY,
      BROAD_USE,
      /\bapp permission\b|\bpermission (?:for|through)\b|\blaws that give\b/i,
      /\bthe permissions we need\b/i,
    ],
    start: 'low',
    startReason: 'services need some permission to store and show your content',
    raise: [LASTING],
    lower: [],
    explanation: 'You give the company permission to use your content to provide the service.',
    nextStep: 'Check whether the permission ends when you delete your content.',
  },
  {
    id: 'liability.limit',
    category: 'liability',
    title: 'Limits what the company owes you',
    match: [
      /\b(?:not|no event|no circumstances|neither|isn't|won't)\b[^.]{0,300}\b(?:be |held )?liable\b/i,
      /(?:\bnot|n't|\bneither\b[^.]{0,40}) have any (?:\w+ )?liability\b/i,
      /\bwe(?:'re| are) (?:also )?not responsible for\b[^.]{0,450}\b(?:any|for) (?:injury, )?(?:loss|damage)/i,
      /\bno (?:event\b[^.]{0,80}\b)?(?:obligation or |responsibility or )?liability\b/i,
      /\bliability\b[^.]{0,160}\b(?:exceed|lesser of|limited to|more than)\b/i,
      /\blimits? (?:our|its|the) liability\b[^.]{0,40}\bto\b/i,
      /\bsole and exclusive remedy\b/i,
      /\b(?:you|to) (?:hereby )?release\b[^.]{0,200}\b(?:claims?|liabilit)/i,
      /\bnot (?:be )?(?:held )?responsible (?:or liable )?for\b[^.]{0,60}\b(?:loss|losses|damages?|harm|injur(?:y|ies))\b/i,
      /(?:\bnot|n't|\bcannot)\b[^.]{0,30}\bclaim (?:back|for)\b[^.]{0,30}\b(?:money|loss|losses|lost)\b/i,
      /\bwe(?:'re|'ll| are| will)? only (?:be )?(?:liable|responsible) for\b/i,
      /\b(?:disclaims?|excludes?) (?:all|any) (?:\w+ )?liabilit/i,
    ],
    exclude: [
      /(?:\bnot|n't)\b (?:\w+ )?(?:exclude|limit|restrict|affect)\b/i,
      /\bcarriers\b[^.]{0,20}\bnot liable\b|\byou (?:are|will) not (?:be )?(?:liable|responsible)\b/i,
      /\bremain liable\b/i,
      /\bApple\b/,
      /\bentrant\b/i,
    ],
    start: 'medium',
    startReason: 'you could be left to cover a loss the company caused',
    raise: [
      {
        pattern: /[$€£]\s?(?:\d{1,2}|100)(?:\.00)?(?!\d|[.,]\d)/,
        reason: 'the most you could recover is very small',
      },
      {
        pattern:
          /\bany direct\b|\bsole and exclusive remedy\b|\bany and all claims\b|\bknown and unknown\b/i,
        reason: 'it covers almost every kind of loss or claim',
      },
    ],
    lower: [],
    explanation: 'The company limits or rules out paying you if something goes wrong.',
    impact: 'You may recover little or nothing for lost data, money or time.',
    nextStep: 'Keep your own copies of anything important. Local law may still protect you.',
  },
  {
    id: 'liability.indemnity',
    category: 'liability',
    title: "You cover the company's losses",
    match: [
      /\b(?:you|users?|customer)\b[^.]{0,120}\bindemnify\b/i,
      /\b(?:you|users?|customer)\b[^.]{0,80}\bhold\b[^.]{0,160}\bharmless\b/i,
      /\byou(?:'ll| will| must| agree to| shall)\b[^.]{0,60}\b(?:reimburse|compensate) us\b/i,
      /\byou(?:'ll| will| are|'re)(?: be)? (?:\w+ )?(?:liable|responsible)\b[^.]{0,120}\b(?:losses|costs|damages?)\b[^.]{0,20}\bwe (?:incur|suffer)/i,
    ],
    exclude: [
      /(?:\bnot|n't)\b (?:be )?(?:required|obliged|have|need) (?:to )?(?:\w+ )?indemnify/i,
      /\bwe (?:will|shall|agree to) (?:defend|indemnify)/i,
    ],
    start: 'high',
    startReason: 'you take on costs with no fixed limit',
    raise: [],
    lower: [
      {
        pattern: /\b(?:only|solely) to the extent\b[^.]{0,60}\byour (?:proven |own )?breach\b/i,
        reason: 'it is limited to your own breach',
      },
    ],
    explanation:
      "You agree to pay the company's costs if someone makes a claim linked to your use.",
    impact: 'You could be asked to pay legal fees and damages.',
    nextStep: 'Be careful with what you post and how you use the service, especially for business.',
  },
  {
    id: 'disputes.arbitration',
    category: 'dispute-resolution',
    title: 'Gives up court or a jury',
    match: [
      /\b(?:must|shall|will)\b[^.]{0,60}\b(?:settled|resolved|decided|submitted)\b[^.]{0,40}\barbitration\b/i,
      /\b(?:binding|mandatory|requires?|sole means|agree|resolved?|determined)\b[^.]{0,120}\barbitration\b/i,
      /\barbitration\b[^.]{0,60}\b(?:binding|mandatory|sole means)\b/i,
      /\bagree(?:ment)? to arbitrate\b/i,
      /\bwaiv\w*\b[^.]{0,80}\bjury\b/i,
      /\bbinding "?Med-Arb\b|\bbinding mediations?\b/i,
    ],
    exclude: [
      /(?:\bnot|n't|\bnever)\b (?:require|agree to|be subject to|subject to)\b/i,
      /\b(?:possibility|option|right) (?:\w+ ){0,3}to (?:invoke|choose|elect)\b|\bunder certain conditions\b/i,
      /\bnot participate in\b[^.]{0,60}\barbitration\b/i,
      /^[\d.\W]*(?:\w+ ){0,4}agreement to arbitrate\W*$/i,
    ],
    start: 'high',
    startReason: 'you give up the right to have a court or jury decide',
    raise: [],
    lower: [ARBITRATION_OPT_OUT],
    lowerElsewhere: [LINKED_ARBITRATION_OPT_OUT],
    explanation: 'Disputes go to a private arbitrator, or are decided without a jury.',
    impact: 'You usually cannot take the company to court, and appeals are limited.',
    nextStep:
      'Search the agreement for "opt out". Some companies let you refuse within about 30 days.',
  },
  {
    id: 'disputes.class-waiver',
    category: 'dispute-resolution',
    title: 'Bans joining group claims',
    match: [
      /\bclass[- ]action waiver\b/i,
      /\b(?:not|no|waive|n't|only)\b[^.]{0,200}\b(?:class|representative|collective)\b[^.]{0,80}\b(?:action|arbitration|member|proceeding)/i,
    ],
    exclude: [
      /\bnot prevent\b|\bnot preclude\b|\bclass-wide settlement\b|\bnotwithstanding the foregoing\b/i,
    ],
    start: 'high',
    startReason: 'you give up the right to join others in one claim',
    raise: [],
    lower: [ARBITRATION_OPT_OUT],
    explanation: 'You can only bring a claim alone, not as part of a group.',
    impact: 'Small losses shared by many people become too costly to pursue.',
    nextStep: 'Check for an opt-out, and note that some countries do not allow this kind of term.',
  },
  {
    id: 'disputes.forum',
    category: 'dispute-resolution',
    title: 'Limits where or when you can sue',
    match: [
      /\bcourts?\b[^.]{0,80}\bexclusive jurisdiction\b/i,
      /\b(?:exclusive(?:ly)?|solely)\b(?:[^.]|\bU\.S\.){0,200}\bcourts?\b/i,
      /\bonly be (?:brought|filed|heard) in\b[^.]{0,30}\bcourts?\b/i,
      /\bwill be brought in\b[^.]{0,60}\bcourts?\b/i,
      /\bonly (?:the )?(?:\w+ ){0,3}courts?\b[^.]{0,40}\b(?:can|may|will|have|has|shall)\b/i,
      /\b(?:claims?|actions?)\b[^]{0,400}\b(?:within|more than)\b[^.]{0,60}\b(?:one|two|six|1|2|6)\b[^.]{0,6}\b(?:years?|months?)\b/i,
    ],
    exclude: [
      /\bcourts?\b[^.]{0,80}(?:\bnot|n't)\b have exclusive\b/i,
      /\bsmall claims court\b(?![^]*\blocated in\b)/i,
      /\bamounts? paid\b|\byou paid\b/i,
      /\bupdate the\b/i,
      /\bappeal\b[^.]{0,30}\bdecisions?\b/i,
    ],
    start: 'medium',
    startReason: 'it can make a valid claim too costly or too late',
    raise: [],
    lower: [
      {
        pattern:
          /^(?![^]*\b(?:small claims|not accepted)\b)[^]*\bcourts?\b[^.]{0,60}\b(?:in your domicile|where you (?:\w+ )?(?:live|reside))\b/i,
        reason: 'you can use a court where you live',
      },
    ],
    explanation: 'Claims must be brought in a set place or before a deadline.',
    impact: 'You might have to travel, hire a distant lawyer or lose the claim by waiting.',
    nextStep: 'If something goes wrong, act early. Consumer law may let you use a local court.',
  },
  {
    id: 'termination.account',
    category: 'termination',
    title: 'Can suspend or close your account',
    match: [
      /\b(?:suspend|terminat|clos|disabl|deactivat|cancel|block|ban|revok|withdraw)\w*\b[^.]{0,120}\b(?:accounts?|access|your (?:\w+ ){0,3}(?:use|services?|subscription)|paid subscription|membership|you as a user)\b/i,
      /\brestrict your access\b/i,
      /(?<!\byou )\b(?:may|can|will) (?:\w+ )?delete (?:\w+ )?accounts?\b/i,
      /\bban a user\b/i,
      /\b(?:memberships?|subscriptions?)\b[^.]{0,20}\bbe cancell?ed\b/i,
      /\b(?:accounts?|access)\b[^.]{0,80}\bbe(?:ing)? (?:suspended|terminated|disabled|closed|blocked|revoked|restricted)\b/i,
    ],
    require: [POWER],
    exclude: [
      READER_MUST_NOT,
      /\byou(?:'re| are)? (?:may|can|free|must|wish|retain|do not)\b[^.]{0,80}\b(?:cancel|terminat|clos|stop|delet|access)/i,
      /(?:^to|\bhow to|\bwhen you|\bafter you|\bif you) (?:cancel|terminate|close|delete|disable)\b/i,
      /\b(?:members?|subscribers?|organi[sz]ations?)\b[^.]{0,80}\b(?:may|can|must|able to)\b/i,
      /\b(?:users|consumers)\b[^.]{0,80}\bright to cancel\b/i,
      /\bwish to cancel\b|\bopportunity to (?:cancel|close)\b|\bclosing your account\b/i,
      /\byou (?:cancel|suspend|close|terminate|become disabled)\b/i,
      READER_CAN_LEAVE,
      /\b(?:cancell?ing|deleting|deactivating)\b[^.]{0,50}\byour (?:account|membership|plan|subscription) (?:does|may|or|will)\b/i,
      /\b(?:memberships?|subscriptions?|plans?) (?:can|may) be cancell?ed\b(?![^.]*\b(?:if|by us|for|without)\b)/i,
      /\bAccount Owner\b|\badministrators\b/,
      /\bnot (?:terminate|cancel|able to)\b|\bwill not ban\b/i,
      /\bsurviv/i,
    ],
    start: 'medium',
    startReason: 'you could lose your account and what is in it',
    raise: [ANY_TIME, NO_NOTICE, DISCRETION],
    lower: [
      {
        pattern: /\bappeal\b[^.]{0,80}\bwithin \d+/i,
        reason: 'you can appeal within a stated time',
      },
    ],
    explanation: 'The company can suspend or end your access.',
    impact: 'You could lose files, purchases, messages or paid time.',
    nextStep: 'Keep copies of anything you would miss, and avoid relying on one account.',
  },
  {
    id: 'changes.terms',
    category: 'unilateral-changes',
    title: 'Can change the agreement',
    match: [
      /\b(?:these|this|our|the) (?:\w+ ){0,2}(?:terms|agreement|policy|conditions|notice|statement)\b[^.]{0,20}\b(?:may|can|could)\b[^.]{0,20}\b(?:chang|modif|updat|revis|amend)/i,
      /\b(?:chang|modif|updat|revis|amend)\w*\b[^.]{0,90}\b(?:these|this|our|the) (?:(?:\w+ ){0,3}(?:terms|agreement|conditions)|(?:privacy )?(?:policy|notice|statement))\b/i,
      /\b(?:latest|current) version\b[^.]{0,30}\bappl(?:y|ies)\b/i,
    ],
    require: [/\b(?:we|us|our|may|reserves?)\b/i, POWER],
    exclude: [
      /\b(?:will|shall) not (?:chang|modif|updat|revis|amend)/i,
      READER_MUST_NOT,
      /\bif you do(?: not|n't) agree\b|\bby continuing\b|\bcontinued use\b/i,
      /\bas (?:may be )?(?:amended|changed|modified|updated)\b|\bopt[- ]?out of\b/i,
      /\bonly be modified\b|\bliable\b/i,
      /\binformation about\b|\bto learn more\b|\brefer to\b|\b(?:as|is|are) described in\b|\bupdate this software\b|\bnotices, including\b|\byou can view\b/i,
    ],
    start: 'medium',
    startReason: 'the deal you accepted can be replaced',
    raise: [ANY_TIME, NO_NOTICE, DISCRETION],
    lower: [
      {
        pattern: /\b(?:unless|until) you (?:expressly |explicitly )?(?:agree|accept|consent)\b/i,
        reason: 'the old terms apply until you agree to new ones',
      },
    ],
    explanation: 'The company can change the terms after you have agreed to them.',
    impact: 'You may be bound by new terms just by continuing to use the service.',
    nextStep: 'Read change notices, and check how to leave if you disagree.',
  },
  {
    id: 'rights.waiver',
    category: 'consumer-rights',
    title: 'Asks you to give up legal rights',
    match: [
      /\bwaiv\w*\b[^.]{0,120}\b(?:statutory|consumer (?:protection|rights|laws?)|right (?:of|to) (?:withdraw|withdrawal|(?:a|any|the)(?: [\w-]+)? refund|cancel|cancellation)|section 1542|cooling[- ]off)\b/i,
      /\bconsumer (?:protection )?(?:laws?|rights) (?:do|does|will|shall) not apply\b/i,
      /\b(?:lose|give up|forfeit)\b[^.]{0,60}\bright (?:of|to) (?:withdraw|withdrawal|a refund|cancel)/i,
    ],
    exclude: [
      /\b(?:cannot|can't|can not|not|non)[- ](?:be )?waiv/i,
      /(?:\bnot|n't)\b[^.]{0,30}\b(?:affect|limit|waive)\b/i,
    ],
    start: 'high',
    startReason: 'you give up protection the law gives you',
    raise: [],
    lower: [],
    explanation: 'The clause asks you to give up rights that consumer law may give you.',
    impact: 'You might not be able to cancel, get a refund or make a claim you otherwise could.',
    nextStep: 'Check your local consumer rights. Some of them cannot be signed away.',
  },
];

/** Rules whose meaning flips when the sentence is negated: "We do not sell your data". */
export const NEGATABLE: Readonly<Partial<Record<string, RegExp>>> = {
  'privacy.sale': NOT_SELLING,
  'privacy.sharing': NOT_SELLING,
};

const TITLES = new Map(RULES.map(({ id, title }) => [id, title]));

export const ruleTitle = (id: string): string => TITLES.get(id) ?? id;
