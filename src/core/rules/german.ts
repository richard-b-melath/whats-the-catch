import { RULES } from './rules.ts';
import type { Adjustment, Rule } from './types.ts';

/**
 * German wording for the same findings. Only patterns live here: levels, reasons and
 * explanations come from the English rules, so the severity methodology stays the same.
 * Patterns run on text from foldGerman(), where "ü" is "ue" and "z. B." has no full stops.
 */
interface GermanWording {
  match: RegExp[];
  require?: RegExp[];
  exclude?: RegExp[];
  /** In the order of the English rule. Undefined where German agreements have no equivalent. */
  raise?: (RegExp | undefined)[];
  lower?: (RegExp | undefined)[];
  lowerElsewhere?: (RegExp | undefined)[];
}

const UMLAUTS: Readonly<Record<string, string>> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };

/** \b and \w only know a to z, and full stops in abbreviations look like sentence ends. */
export const foldGerman = (text: string): string =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[äöüß]/g, (letter) => UMLAUTS[letter] ?? letter)
    .replace(/\b(z|u|d|i|o)\. ?(b|a|h|d|s|r|ae)\./g, '$1$2')
    .replace(/\b(nr|abs|art|ziff|bzw|ggf|inkl|vgl|ca|evtl|sog|gem|zzgl|etc|usw|lit)\./g, '$1')
    .replace(/(\d)\.(?=\d)/g, '$1,');

export const GERMAN_ABBREVIATION =
  /\b(?:z|u|d|i|B|a|h|S|Nr|Abs|Art|Ziff|bzw|ggf|inkl|vgl|ca|evtl|sog|gem|zzgl|lit)\.\s*$/u;

export const GERMAN_NEGATED = /\b(?:nicht|niemals|nie|kein\w*|weder)\b/;
export const GERMAN_EXCEPTION =
  /\b(?:ausser|ausgenommen|mit ausnahme|es sei denn|sofern nicht|soweit nicht|abgesehen)\b/;
export const GERMAN_REGIONAL =
  /\b(?:wenn|falls|sofern|soweit|fuer) [^.]{0,80}\b(?:in den usa|in der eu|in der schweiz|in oesterreich|in frankreich|im vereinigten koenigreich|ausserhalb (?:der eu|des ewr|deutschlands))\b/;

const PERSON =
  '\\w*(?:nutzer|kunde|user|mitglied|teilnehmer|abonnent|verbraucher|besteller|mandant)\\w*';
const READER = `(?:sie|du|(?:der|die|das|dem|den|des|ein|eine|jeder|jedes) ${PERSON})`;

const READER_MUST_NOT = new RegExp(
  `^\\W*(?:\\(?[\\w,]{1,7}[.)]?\\s+)?${READER} (?:duerfen|darf|darfst|koennen|kann|kannst|muessen|muss|musst|werden|wird|wirst|verpflichte\\w*|stimm\\w*|erklaer\\w*)\\b[^.]*\\b(?:nicht|kein\\w*|untersagt)\\b|\\b${READER} (?:ist|sind|bist) (?:es )?(?:nicht (?:gestattet|berechtigt|erlaubt|befugt)|untersagt|verboten)`,
);
/** The reader's own right to leave. */
const READER_CAN = new RegExp(
  `\\bes sei denn,? (?:sie|du) (?:\\w+ )?kuendig|\\b(?:hat|haben|hast) ${READER} (?:\\w+ )?(?:das|ein) recht\\b|\\b${READER} [^.,]{0,80}\\b(?:kuendigen|deaktivieren|loeschen|beenden) (?:kann|kannst|koennen)\\b|\\b(?:koennen|kannst|kann|darf|duerfen) (?:sie|du|(?:der|die|jeder|vom) ${PERSON})\\b|\\b${READER} (?:koennen|kannst|kann|(?:ist|sind|bist) (?:\\w+ )?berechtigt|hat das recht|haben das recht|hast das recht)\\b|\\b(?:kann|koennen) vom ${PERSON}\\b|\\b(?:ist|sind) (?:der|die) ${PERSON} (?:\\w+ )?berechtigt|\\b(?:wenn|falls|sobald|nachdem|sofern|solange) ${READER} [^.,]{0,80}\\b(?:kuendig|loesch|beend)|\\bsie ihr\\w* [^.,]{0,80}\\b(?:kuendigen|loeschen|beenden|schliessen)\\b|\\bdu dein\\w* [^.,]{0,80}\\b(?:kuendig|loesch|beend)`,
);
const POWER =
  /\b(?:kann|koennen|darf|duerfen|wird|werden|behaelt|behalten|vorbehalten|berechtigt|befugt|moeglich|recht)\b/;

const PERSONAL_DATA =
  /\b(?:personenbezogen\w*|persoenlich\w*|dein\w*|ihre\w*|erhoben\w*|gesammelt\w*) (?:\w+ )?(?:daten|informationen|angaben)\b|\b(?:nutzer|nutzungs|kunden|kontakt|standort|profil|bewegungs)daten\b|\bdaten\b[^.]{0,40}\b(?:ueber|von) (?:sie|dich|ihnen|dir)\b|\bip-adresse|\b(?:geraete|werbe)kennung|\bcookies\b/;

const ANY_TIME =
  /\bjederzeit\b(?! widerruf)|\bohne (?:die )?angabe (?:von|eines|der) gr(?:und|uende)|\bohne grund\b|\baus (?:jedem )?beliebig\w* grund/;
const NO_NOTICE =
  /\bohne (?:(?:vorherige|weitere|gesonderte|vorhergehende)\w* )*(?:ankuendigung|benachrichtigung|mitteilung|hinweis|vorwarnung|abmahnung|information)\b/;
/** "Billiges Ermessen" must be fair by law, so it doesn't count. */
const DISCRETION =
  /\b(?:eigenem|freiem|freien|alleinigem|alleinigen|unserem|eigenen)(?: (?!billig)\w+)? ermessen\b/;
const LASTING =
  /\b(?:unwiderruflich|unbefristet|zeitlich unbe(?:grenzt|schraenkt)|dauerhaft|auf dauer|ewig)\w*|\bzeitlich\w*[^.]{0,30}\bun(?:beschraenkt|begrenzt)/;
const SENSITIVE =
  /\bstandort|\bgesundheit|\bbiometr|\bkinder|\badressbuch|\bprivate nachrichten\b|\bsprachaufnahme/;
const AGREES_FIRST =
  /^(?![^]*(?:\b(?:gilt|gelten)\b[^.]{0,80}\b(?:erteilt|angenommen|genehmigt|zugestimmt)|\bschweigen))[^]*\b(?:nur|erst|ausdruecklich\w*)\b[^.]{0,60}\b(?:zustimm|einwillig|einverstaendnis)/;
const OPT_OUT =
  /\b(?:schiedsvereinbarung|schiedsverfahren)[^]{0,200}\b(?:ablehn|widersprech|widersprich)[^]{0,120}\binnerhalb von \w+ tagen/;

const PRICE =
  '(?:\\w*preise?[ns]?|\\w*gebuehr(?:en)?|\\w*entgelte?[ns]?|beitrag\\w*|beitraege\\w*|zinss\\w+)';
const CHANGE =
  '(?:(?:ver)?aender\\w*|(?:ver|ge)+aendert|abzuaendern|anpass\\w*|anzupassen|angepasst|erhoeh\\w*|aktualisier\\w*|anheb\\w*|anzuheben|angehoben)';
const TERMS =
  '(?:(?:allgemeinen? )?(?:\\w*bedingungen|agb)|datenschutz(?:erklaerung|richtlinie|hinweise?|bestimmungen)|\\w*richtlinien?|vereinbarung)';
const REVISE =
  '(?:(?:ver)?aender\\w*|geaendert|abzuaendern|anpass\\w*|anzupassen|angepasst|aktualisier\\w*|ueberarbeite\\w*)';

const CONTENT =
  /\b(?:\w*inhalte?[ns]?|beitrag|beitraege\w*|\w*fotos?|bilder\w*|\w*texte\w*|materiali?en|werke?n?|anzeigen?|bewertungen|uploads)\b/;
const BROAD_USE =
  /\bwerb(?:ung|e|lich|en)\w*|\bbewerb(?:en|ung de[rs])|\bvermarkt|\bmarketing|\btrainier|\btraining|\bkuenstliche\w* intelligenz|\bki\b|\bmaschinelle\w* lernen|\bbeliebig|\balle\w* (?:\w+ )?medien|\b(?<!nicht[- ])kommerziell/;
const RIGHTS =
  '(?:\\w*lizenz\\w*|(?:nutzungs|verwertungs)rechte?\\b|recht(?:e)?,? [^.]{0,160}\\b(?:zu \\w+|\\w+zu\\w+en)\\b)';
const GRANT =
  '(?:raeum\\w*|einraeum\\w*|einzuraeumen|gewaehr\\w*|erteil\\w*|uebertraeg\\w*|uebertrag\\w*)';
const GIVES_LICENCE = [
  new RegExp(`\\b${READER}\\b[^.]{0,200}\\b${GRANT}\\b[^.]{0,300}\\b${RIGHTS}`),
  new RegExp(`\\b${GRANT} ${READER}\\b[^.]{0,400}\\b${RIGHTS}`),
];
const NOT_A_CONTENT_LICENCE = [
  new RegExp(`\\b${GRANT} (?:\\w+ ){0,3}(?:ihnen|dir|dem ${PERSON}|den ${PERSON})\\b`),
  /\bkein\w* (?:\w+ )?(?:rechte?|lizenz\w*)\b/,
  /\b(?:auf|an) sie\b|\bwird\b[^.]{0,120}\beingeraeumt/,
  /\bfeedback\b|\bgewaehrleist|\bdatenschutzgesetz|\bgesetzliche\w* rechte/,
];

const CLOSE =
  '(?:sperr\\w*|gesperrt|kuendig\\w*|gekuendigt|deaktivier\\w*|schliess\\w*|geschlossen|loeschen|geloescht|beend\\w*|aussetz\\w*|auszusetzen|ausgesetzt|zurueckgestuft|entzieh\\w*|entzogen|einschraenken|einzuschraenken|eingeschraenkt)';
const ACCESS =
  '(?:\\w*konto|\\w*konten|\\w*accounts?|zugang\\w*|zugriff|mitgliedschaft|\\w*abo|\\w*abonnements?|\\w*vertrag|\\w*vertraege|\\w*vertragsverhaeltnis\\w*|(?:ihre|deine|weitere[nr]?) nutzung|(?:der|die|den|einen|einzelne) (?:nutzer|user|kunden|mitglieder))';

const GERMAN: Readonly<Record<string, GermanWording>> = {
  'privacy.sale': {
    match: [
      /\b(?:daten|informationen)\b[^.]{0,80}\b(?:weiter)?verkauf(?:t|en)\b/,
      /\b(?:weiter)?verkauf(?:t|en)\b[^.]{0,80}\b(?:daten|informationen)\b/,
      /\bverkauf (?:\w+ ){1,4}(?:daten|informationen)\b/,
    ],
    require: [PERSONAL_DATA],
    exclude: [
      READER_MUST_NOT,
      /\bunternehmens?\w*\b[^.]{0,60}\bverkauf|\bverkauf\w*\b[^.]{0,40}\bunternehmens/,
    ],
    lower: [
      /\b(?:widersprech|widersprich|widerspruch)\w*[^.]{0,60}\bverkauf|\bverkauf[^.]{0,60}\bwiderspr/,
    ],
  },
  'privacy.sharing': {
    match: [
      /\bdaten\b[^.]{0,160}\ban (?:ihre|deine|den|die|unsere)[mnr]? [\w-]*(?:anbieter|arbeitgeber|partner|unternehmen)\w* (?:weitergibt|weitergeben|uebermittelt|uebermitteln)\b/,

      /\b(?:weitergeb\w*|weitergegeben|weitergabe|weitergeleitet|weiterleit\w*|uebermittel\w*|uebermittl\w*|offenleg\w*|offengelegt|geteilt|teilen|bereitgestellt|bereitstell\w*)\b[^.]{0,220}\b(?:werbe(?:partner|treibende|netzwerk|kunde)\w*|werbung|werbezweck\w*|marketing\w*|\w*partnern?|dritte[nr]?|drittanbieter\w*|andere\w* unternehmen)\b/,
      /\b(?:werbe(?:partner|treibende|netzwerk|kunde)\w*|\w*partnern?|dritten?|drittanbieter\w*|andere\w* unternehmen)\b[^.]{0,220}\b(?:weitergeb\w*|weitergegeben|weiterleit\w*|weitergeleitet|uebermittel\w*|offenleg\w*|offengelegt|geteilt|teilen|bereitgestellt)\b/,
      /\b(?:werbe\w*|\w*partner|dritte|drittanbieter|unternehmen)\b[^.]{0,160}\b(?:erheben|erfassen|nutzen|verwenden|verarbeiten|erhalten|sammeln)\b[^.]{0,160}\b(?:werb(?:ung|e)\w*|marketing\w*|eigenen? zwecke\w*)/,
      /\b(?:werbepartner|werbetreibende)\w*[^.]{0,160}\b(?:erheben|erfassen|verwenden|nutzen|setzen|sammeln|verarbeiten|erhalten)\b/,
      /\b(?:erheben|verwenden|nutzen|setzen)\b[^.]{0,20}\bunsere werbepartner\b/,
    ],
    require: [PERSONAL_DATA],
    exclude: [
      READER_MUST_NOT,
      new RegExp(
        `\\b(?:koennen sie|sie koennen|kannst du|du kannst|(?:nutzer|kunde) kann)\\b[^.]{0,80}\\b(?:teilen|weitergeb)`,
      ),
      /\b(?:in unserem auftrag|im auftrag|auftragsverarbeit\w*|dienstleister\w*|rechtlich\w* verpflicht\w*|gesetzlich\w* (?:verpflicht\w*|vorgeschrieben\w*|vorschriften)|behoerden?|gericht\w*)\b/,
      /\b(?:recht|rechte) auf\b|\banonym|\baggregiert|\buebertragbarkeit|\binformiert\b[^.]{0,80}\bdatenschutz/,
      /\b(?:drittland|drittlaender|drittstaat)/,
    ],
    raise: [SENSITIVE],
    lower: [/\b(?:der|dieser) (?:weitergabe|uebermittlung)\b[^.]{0,60}\bwidersprech/],
  },
  'privacy.retention': {
    match: [
      /\b(?:speicher\w*|gespeichert|aufbewahr\w*|aufbewahrt|behalten|vorgehalten)\b[^.]{0,200}\b(?:solange|so lange|laenger|unbegrenzt|unbefristet|nach (?:\w+ ){0,2}(?:loeschung|beendigung|kuendigung|schliessung|vertragsende|vertragsbeendigung|ablauf))\b/,
      /\b(?:solange|so lange|laenger|nach (?:\w+ ){0,2}(?:loeschung|beendigung|kuendigung|schliessung|vertragsende|vertragsbeendigung))\b[^.]{0,200}\b(?:speicher\w*|gespeichert|aufbewahr\w*|aufbewahrt)\b/,
    ],
    require: [/\b(?:\w*daten|informationen|angaben|nachrichten|inhalte)\b/],
    exclude: [
      READER_MUST_NOT,
      /\bnicht (?:\w+ )?(?:gespeichert|aufbewahrt)\b|\bnicht (?:mehr )?verpflichtet\b/,
      /\bip-adresse/,
      /\banonym/,
    ],
    raise: [LASTING, SENSITIVE],
  },
  'financial.price-change': {
    match: [
      new RegExp(`\\b${PRICE}\\b[^.]{0,100}\\b${CHANGE}\\b`),
      new RegExp(`\\b${CHANGE}\\b[^.]{0,60}\\b${PRICE}\\b`),
      /\b(?:preis|gebuehren|entgelt)(?:aenderung|erhoehung|anpassung)\w*/,
    ],
    require: [POWER],
    exclude: [
      READER_MUST_NOT,
      READER_CAN,
      /\bhaft(?:et|en|ung)\b|\bmehrwertsteuer\w* (?:aender|angepasst)|\bangezeigt|\bwenn (?:sie|du) [^.]{0,40}\bnicht (?:zustimm|einverstanden)/,
      new RegExp(`\\b${REVISE}\\b[^.]{0,20}\\b${TERMS}\\b`),
    ],
    raise: [NO_NOTICE],
    lower: [AGREES_FIRST],
  },
  'financial.fees': {
    match: [
      /\b(?:mahn|storno|stornierungs|bearbeitungs|verzugs|ruecklast\w*|kuendigungs|service|verspaetungs|reaktivierungs)(?:gebuehr|entgelt|pauschale|kosten)\w*/,
      /\bverzugszins\w*|\bvertragsstrafe\w*|\bschadenspauschale\w*/,
      /\bruecklastschrift\w*[^.]{0,100}\b(?:kosten|gebuehr|entgelt|erstattung|belast)|\b(?:kosten|gebuehr\w*)\b[^.]{0,100}\bruecklastschrift/,
      /\b(?:zusaetzliche|weitere) (?:kosten|gebuehren|entgelte)\b[^.]{0,80}\b(?:berechn|anfallen|entstehen|erhoben|erheben)/,
    ],
    exclude: [
      /\b(?:keine|ohne)\b[^.]{0,30}(?:gebuehr|kosten|entgelt|strafe)|\bohne dass\b|\bnicht (?:an|erhoben|berechnet)\b|\bgilt nicht\b/,
      /\bschiedsgericht/,
    ],
    raise: [/^(?![^]*(?:\d\s?(?:%|€|euro|eur|prozent)|[$€£]\s?\d))/],
    lower: [
      /\b(?:hoechstens|maximal|bis zu|nicht mehr als)\b[^.]{0,30}\d\s?(?:%|€|euro|eur|prozent)/,
    ],
  },
  'renewal.automatic': {
    match: [
      /\bautomatisch\b[^.]{0,80}\b(?:abonnent|kostenpflichtig|bezahlt)[^.]{0,160}\bkuendig/,

      /\bverlaenger\w*\b[^.]{0,140}\b(?:automatisch\w*|stillschweigend|jeweils|um (?:weitere|einen|ein|die|zwoelf|sechs|\d+)\b|auf unbestimmte zeit)/,
      /\b(?:automatisch\w*|stillschweigend\w*|auf unbestimmte zeit)\b[^.]{0,120}\b(?:verlaenger|erneuer|abgebucht|belastet|berechnet)/,
      /\b(?:bis|sofern|wenn|falls|solange)\b[^.]{0,80}\b(?:kuendig|gekuendigt)\w*[^.]{0,120}\b(?:verlaenger|belast|abbuch|abgebucht|berechn)/,
      /\bwiederkehrend\w* (?:\w+ )?(?:zahlung|gebuehr|abrechnung|belastung|abbuchung)/,
      /\b(?:laeuft|fortgesetzt|besteht|fortlaufend)\b[^.]{0,80}\bbis\b[^.]{0,60}\bkuendig/,
      /\bgeht\b[^.]{0,80}\b(?:kostenpflichtige\w*|bezahl\w*) (?:\w+ )?(?:abo|mitglied|vertrag)/,
    ],
    require: [
      /\b(?:\w*abo\w*|\w*vertrag\w*|\w*mitglied\w*|\w*tarif\w*|\w*laufzeit|\w*zahl\w*|test\w*|\w*gebuehr\w*|\w*pakete?s?)\b/,
    ],
    exclude: [
      /\bautomatische\w* verlaengerung\w* (?:\w+ )?(?:ausschalt|deaktivier|beend)/,
      /\b(?:nicht|keine?)\b[^.]{0,20}\b(?:automatisch|verlaenger)/,
      /\b(?:gewaehrleistung|widerruf|liefer|rueckgabe|garantie)\w*frist/,
    ],
    raise: [
      /\b(?:dann|jeweils|zu diesem zeitpunkt) (?:\w+ )?(?:aktuell|gueltig|geltend)\w* (?:\w+ )?(?:\w*preis|\w*tarif|\w*gebuehr|\w*entgelt)/,
      /\b(?:[89]|[1-9]\d|vierzehn|dreissig) tage?\b[^.]{0,40}\b(?:vor|zum|ablauf)\b|\bfrist von (?:\w+ )?(?:zwei|drei|vier|sechs|\d+|einem) (?:wochen|monat\w*)[^.]{0,40}\b(?:vor|zum|ablauf)\b/,
    ],
    lower: [/\b(?:erstatt|rueckzahl)\w*[^.]{0,80}\bverlaenger\w*[^.]{0,60}\binnerhalb\b/],
  },
  'cancellation.non-refundable': {
    match: [
      /\bohne (?:\w+ )?(?:rueck)?erstattung\b/,

      /\bnicht (?:\w+ )?(?:\w*erstattungsfaehig|\w*erstattbar|\w*erstattet|zurueckgezahlt|zurueckerstatt\w*)\b/,
      /\bkeine?n? (?:\w+ ){0,5}?(?:\(?anteilige\)? )?(?:\w*erstattung|rueckzahlung|rueckverguetung)\w*/,
      /\bkein\w* anspruch\b[^.]{0,80}\b(?:\w*erstattung|rueckzahlung)/,
      /\b(?:\w*erstattung|rueckzahlung)\w*\b[^.]{0,60}\b(?:ausgeschlossen|nicht moeglich|erfolgt nicht|findet nicht)/,
    ],
    exclude: [/\bunberuehrt\b/, /\bnicht\b[^.]{0,40}\b(?:beschraenk|beeintraechtig|einschraenk)/],
    raise: [
      /\b(?:wenn|falls|sofern) wir\b[^.]{0,80}\b(?:kuendig|sperr|einstell|beend)|\bim falle? (?:einer|der) (?:sperr|kuendigung durch (?!den|sie|dich))/,
    ],
  },
  'licence.broad': {
    match: GIVES_LICENCE,
    require: [CONTENT, BROAD_USE],
    exclude: NOT_A_CONTENT_LICENCE,
    raise: [LASTING],
    lower: [
      /\b(?:endet|erlischt)\b[^.]{0,80}\b(?:loesch|entfern)/,
      /\b(?:einstellungen)\b[^.]{0,60}\b(?:widersprech|deaktivier)|\b(?:widersprech|deaktivier)\w*[^.]{0,60}\beinstellungen/,
    ],
  },
  'licence.service': {
    match: GIVES_LICENCE,
    require: [CONTENT],
    exclude: [...NOT_A_CONTENT_LICENCE, BROAD_USE],
    raise: [LASTING],
  },
  'liability.limit': {
    match: [
      /\b(?:haftung|haftet|haften)\b[^.]{0,300}\b(?:ausgeschlossen|beschraenkt|begrenzt)\b/,
      /\b(?:beschraenkt|begrenzt|ausgeschlossen)\b[^.]{0,60}\b(?:haftung)\b/,
      /\b(?:haftet|haften)\b[^.]{0,160}\b(?:nicht|nur|ausschliesslich|lediglich)\b/,
      /\b(?:nicht|keine\w*|nur)\b[^.]{0,40}\b(?:haftbar|haftet|haften|haftung)\b/,
      /\bnicht (?:\w+ )?verantwortlich\b[^.]{0,80}\b(?:schaed|schaden|verlust)|\b(?:schaed|schaden|verlust)\w*[^.]{0,80}\bnicht (?:\w+ )?verantwortlich/,
      /\bschadensersatzansprueche\b[^.]{0,80}\bausgeschlossen/,
      /\b(?:kein\w*|weder|nicht)\b[^.]{0,200}\b(?:verantwort(?:lich|ung|lichkeit)|haft(?:bar|et|en|ung))\b[^.]{0,500}\b(?:schaed|schaden|verlust|handlung|untaetig|aenderung|aussetzung)/,
      /\b(?:verantwort(?:lich|ung)|haft(?:bar|et|en))\b[^.]{0,40}\b(?:weder|nicht)\b/,
      /\buebersteig\w*[^.]{0,80}\b\w*haftung\b|\b\w*haftung\b[^.]{0,500}\b(?:uebersteig|nicht mehr als|hoechstens)/,
      /\bkein\w* (?:verantwortung|haftung) fuer\b/,
    ],
    exclude: [
      /\bnicht (?:\w+ ){0,2}(?:ausgeschlossen|beschraenkt|eingeschraenkt)\b/,
      new RegExp(
        `\\b(?:haften|haftet|haftest) (?:\\w+ )?${READER}\\b(?! gegenueber)|\\b${READER} (?:haften|haftet|haftest)\\b`,
      ),
      /\bunberuehrt\b/,
    ],
    raise: [
      /(?<![\d.,])(?:\d{1,2}|100)(?:,00)?\s?(?:€|\$|(?:euro|eur)\b)/,
      /\bhaft\w*[^.]{0,20}\b(?:jegliche|saemtliche|alle arten)|\bjegliche\w* haftung/,
    ],
  },
  'liability.indemnity': {
    match: [
      /\bstell(?:t|en|st)\b[^.]{0,600}\bfrei\b/,
      /\b(?:freizustellen|freistell\w*|freigestellt|schadlos\w*)\b/,
      new RegExp(
        `\\b${READER}\\b[^.]{0,80}\\bersetz\\w*[^.]{0,80}\\b(?:schaden|kosten|aufwendungen)`,
      ),
    ],
    require: [
      /\b(?:anspr(?:uech|uch)\w*|forderungen|schaed\w*|schaden|kosten|haftung)\b/,
      new RegExp(`\\b${READER}\\b`),
    ],
    exclude: [
      /\b(?:wir|uns) (?:stellen|verpflichten)\b|\bstellen wir\b/,
      /\bfreistellung\w*\b[^.]{0,60}\b(?:besteht nicht|gilt nicht|entfaellt)|\bschadloshaltung\w* gilt nicht/,
      /\bkunde wird\b[^.]{0,60}\bfreigestellt|\bstellt (?:den|die) (?:kunden|nutzer)\b/,
    ],
    lower: [
      /\bschuldhaft\w*|\b(?:nicht )?zu vertreten\b|\bes sei denn\b[^.]{0,80}\b(?:verschulden|verantwortlich)/,
    ],
  },
  'disputes.arbitration': {
    match: [
      /\bschieds(?:gericht|verfahren|klausel|vereinbarung|richter)\w*[^.]{0,160}\b(?:verbindlich|bindend|endgueltig|entschieden|beigelegt|ausschliesslich|unterwerfen|stimm)/,
      /\b(?:verbindlich|bindend|endgueltig|ausschliesslich|entschieden|beigelegt|unterwerfen|stimm)\w*\b[^.]{0,160}\bschieds(?:gericht|verfahren|richter)/,
      /\b(?:obligatorisch|verpflichtend)\w*[^.]{0,40}\bschieds|\bschiedsgericht\w*[^.]{0,160}\b(?:anstelle|vorschreib)/,
      /\bverzicht\w*[^.]{0,100}\b(?:geschworenen|ordentliche\w* gericht)/,
    ],
    exclude: [/\b(?:nicht|kein\w*)\b[^.]{0,60}\bschieds/, /\bschlichtungsstelle/],
    lower: [OPT_OUT],
    lowerElsewhere: [OPT_OUT],
  },
  'disputes.class-waiver': {
    match: [
      /\b(?:nicht|kein\w*|nur|verzicht\w*)\b[^.]{0,200}\b(?:sammel|gruppen|verbands)(?:klage|verfahren)/,
      /\b(?:sammel|gruppen|verbands)(?:klage|verfahren)\w*[^.]{0,120}\b(?:nicht|verzicht\w*|ausgeschlossen|unzulaessig)/,
    ],
    lower: [OPT_OUT],
  },
  'disputes.forum': {
    match: [
      /\b(?:zustaendigkeit|gerichtsbarkeit) der\b[^.]{0,60}gerichte?\b/,
      /\bvor (?:den|dem|einem)\b[^.]{0,60}gericht(?:en)?\b[^.]{0,80}\b(?:anhaengig|einzureichen|zu erheben|zu verhandeln)/,

      /\bgerichtsstand\b[^.]{0,200}\b(?:ist|sind|wird|vereinbart)\b|\b(?:ist|sind|wird)\b[^.]{0,120}\bgerichtsstand\b/,
      /\bausschliesslich\w*\b[^.]{0,100}\bgerichte?n?\b|\bgerichte?n?\b[^.]{0,100}\bausschliesslich/,
      /\banspr(?:ueche|uch)\b[^.]{0,120}\bverjaehr\w*[^.]{0,80}\b(?:ein|eine[mrs]?|zwei|sechs|zwoelf|\d+) (?:jahr|monat)/,
    ],
    exclude: [
      // Terms only for businesses don't limit the public.
      /\bkaufm(?:ann|aenn)|\b\w*kaufleute|\bjuristische\w* person|\bunternehmer\b|\bgeschaeftliche person/,
      /\bkeinen? (?:allgemeinen )?gerichtsstand|\bnicht ausschliesslich|\bzusaetzlich\w* gerichtsstand|\bunberuehrt\b/,
    ],
    lower: [
      /\b(?:an|am|in)\b[^.]{0,30}\b(?:ihre[mns]?|deine[mns]?|seine[mns]?) (?:\w+ )?(?:wohnsitz|wohnort|aufenthalt)/,
    ],
  },
  'termination.account': {
    match: [
      new RegExp(`\\b${CLOSE}\\b[^.]{0,140}\\b${ACCESS}\\b`),
      new RegExp(`\\b${ACCESS}\\b[^.]{0,200}\\b${CLOSE}\\b`),
    ],
    require: [POWER],
    exclude: [
      READER_MUST_NOT,
      READER_CAN,
      /\bunberuehrt\b|\bhaft(?:et|ung|bar)\b|\brechte einzuschraenken\b|\b(?:wenn|falls|sobald) (?:ihr|dein)\w* [^.,]{0,60}\b(?:geloescht|gekuendigt|geschlossen) (?:wird|wurde|ist)\b|\b(?:nach|bei) (?:\w+ ){0,2}\w*(?:beendigung|kuendigung|loeschung|sperrung)\b|\bbeschwerde(?:management|verfahren)|\bfrist gilt nicht|\bvertrag\w*\b[^.]{0,200}\bgeschlossen\b|\bvertragsabschluss/,
      /\bnicht (?:\w+ )?(?:kuendigen|gekuendigt|gesperrt|beenden)\b/,
      /\b(?:automatische\w* )?verlaenger/,
      /\bihre kuendigung|\bdeine kuendigung|\bkuendigung (?:durch|des) (?:den |die )?(?:nutzer|kunden)/,
    ],
    raise: [ANY_TIME, NO_NOTICE, DISCRETION],
    lower: [
      /\b(?:widerspr|beschwerde|einspruch)\w*[^.]{0,80}\binnerhalb\b[^.]{0,30}\b(?:tag|woche|monat)/,
    ],
  },
  'changes.terms': {
    match: [
      new RegExp(`\\b${REVISE}\\b(?:(?!\\bgegen\\b)[^.]){0,80}\\b${TERMS}\\b`),
      new RegExp(`\\b${TERMS}\\b[^.]{0,140}\\b${REVISE}\\b`),
      /\b(?:aenderung\w*|neue\w* (?:bedingungen|fassung))\b[^.]{0,160}\bals (?:angenommen|genehmigt|erteilt|vereinbart)/,
    ],
    require: [POWER],
    exclude: [
      READER_MUST_NOT,
      /\bkuendig|\bbeduerfen\b|\bzustimmung (?:von )?dritter|\bschriftform|\bhaft(?:et|ung)\b|\bnicht (?:\w+ )?(?:geaendert|aendern)\b/,
      /\b(?:wenn|falls|sofern) (?:sie|du)\b[^.]{0,60}\bnicht (?:zustimm|einverstanden)/,
      /\bin der jeweils\b|\binformationen (?:ueber|zu)\b|\bdrittanbieter/,
    ],
    raise: [ANY_TIME, NO_NOTICE, DISCRETION],
    lower: [AGREES_FIRST],
  },
  'rights.waiver': {
    match: [
      /\bverbraucherschutz\w*[^.]{0,80}\bnicht\b[^.]{0,60}\b(?:anwendbar|gelten|anwendung)/,
      /\bverzicht\w*[^.]{0,80}\brecht auf\b[^.]{0,80}\b(?:\w*erstattung|widerruf|kuendigung)/,

      new RegExp(
        `\\b${READER}\\b[^.]{0,300}\\bwiderrufsrecht\\w*[^.]{0,100}\\b(?:verzicht|verlier|erlischt)`,
      ),
      new RegExp(
        `\\b${READER}\\b[^.]{0,200}\\b(?:verzicht|verlier)\\w*[^.]{0,120}\\b(?:widerrufsrecht|recht auf widerruf|verbraucherrecht|gesetzliche\\w* rechte)`,
      ),
      /\bverzicht\w* (?:sie|du|der \w+)\b[^.]{0,120}\b(?:1542|widerrufsrecht|verbraucherrecht|gesetzliche\w* rechte)/,
    ],
    exclude: [/\bnicht (?:\w+ )?verzicht|\bverzicht\w*[^.]{0,20}\bnicht\b|\bunberuehrt\b/],
  },
};

const withPatterns = (
  adjustments: readonly Adjustment[] = [],
  patterns: readonly (RegExp | undefined)[] = [],
): Adjustment[] =>
  adjustments.flatMap(({ reason }, index) => {
    const pattern = patterns[index];
    return pattern ? [{ pattern, reason }] : [];
  });

export const GERMAN_RULES: readonly Rule[] = RULES.flatMap((rule) => {
  const wording = GERMAN[rule.id];
  if (!wording) return [];
  const { match, require = [], exclude = [] } = wording;
  return [
    {
      ...rule,
      match,
      require,
      exclude,
      raise: withPatterns(rule.raise, wording.raise),
      lower: withPatterns(rule.lower, wording.lower),
      lowerElsewhere: withPatterns(rule.lowerElsewhere, wording.lowerElsewhere),
    },
  ];
});

const SHARE_OR_SELL =
  '(?:verkauf|weitergeb|weitergegeben|weitergabe|weiterleit|weitergeleitet|uebermittel|uebermittl|offenleg|offengelegt|geteilt|teilen|bereitgestellt)\\w*';
const NOT_SELLING = new RegExp(
  `\\b(?:nicht|niemals|nie|kein\\w*|weder)\\b[^.;]{0,120}\\b${SHARE_OR_SELL}|\\b${SHARE_OR_SELL}[^.;]{0,120}\\b(?:nicht|niemals|nie)\\b`,
);

export const GERMAN_NEGATABLE: Readonly<Partial<Record<string, RegExp>>> = {
  'privacy.sale': NOT_SELLING,
  'privacy.sharing': NOT_SELLING,
};
