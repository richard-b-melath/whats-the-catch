import { describe, expect, it } from 'vitest';
import { analyze } from '../analyze.ts';
import { GERMAN_RULES } from './german.ts';
import { RULES } from './rules.ts';

const run = (text: string) => analyze({ source: 'paste', text }).findings;
const ids = (text: string) => [...new Set(run(text).map(({ ruleId }) => ruleId))];

/** Invented wording. `yes` must trigger the rule; `no` must not. */
const CASES: Record<string, { yes: string[]; no: string[] }> = {
  'privacy.sale': {
    yes: ['Wir dürfen Ihre personenbezogenen Daten an andere Firmen verkaufen.'],
    no: [
      'Wir verkaufen Ihre personenbezogenen Daten nicht.',
      'Wir werden Ihre Daten niemals an andere verkaufen.',
      'Wir verkaufen Schuhe und Kleidung, die Sie online bestellen.',
    ],
  },
  'privacy.sharing': {
    yes: [
      'Wir geben dies weiter: Ihre Daten können an unsere Werbepartner übermittelt werden, und die Weitergabe Ihrer Daten an Dritte ist möglich.',
      'Ihre personenbezogenen Daten werden von uns an unsere Partner weitergegeben.',
    ],
    no: [
      'Wir geben Ihre personenbezogenen Daten nicht an Dritte weiter und eine Weitergabe an Dritte erfolgt nicht.',
      'Ihre personenbezogenen Daten werden an Dienstleister weitergegeben, die sie in unserem Auftrag verarbeiten.',
    ],
  },
  'privacy.retention': {
    yes: ['Einige Ihrer Daten werden auch nach der Löschung Ihres Kontos gespeichert.'],
    no: ['Ihre Daten werden nach der Löschung des Kontos nicht gespeichert.'],
  },
  'financial.price-change': {
    yes: [
      'Wir können die Preise für das Abo von Zeit zu Zeit ändern.',
      'Der Anbieter ist berechtigt, die monatlichen Entgelte anzupassen.',
    ],
    no: ['Die Nutzung ist für Sie unentgeltlich und kann angepasst werden.'],
  },
  'financial.fees': {
    yes: ['Bei Zahlungsverzug berechnen wir eine Mahngebühr.'],
    no: ['Für Sie entstehen keine Bearbeitungsgebühren.'],
  },
  'renewal.automatic': {
    yes: [
      'Ihr Abonnement verlängert sich automatisch um einen Monat.',
      'Die Mitgliedschaft läuft bis zu Ihrer Kündigung weiter.',
      'Der Vertrag verlängert sich auf unbestimmte Zeit.',
    ],
    no: ['Ihr Abonnement verlängert sich nicht automatisch.'],
  },
  'cancellation.non-refundable': {
    yes: [
      'Zahlungen sind nicht erstattungsfähig.',
      'Es besteht kein Anspruch auf Rückzahlung bereits gezahlter Beträge.',
    ],
    no: ['Ihr Recht auf Erstattung bleibt unberührt.', 'Wir erstatten Ihnen den vollen Betrag.'],
  },
  'licence.broad': {
    yes: [
      'Sie räumen uns eine unwiderrufliche Lizenz ein, Ihre Inhalte für Werbung zu nutzen.',
      'Mit dem Hochladen gewährst du uns eine weltweite Lizenz, deine Fotos kommerziell zu nutzen.',
    ],
    no: ['Wir gewähren Ihnen eine Lizenz, unsere Inhalte und Werbung zu nutzen.'],
  },
  'licence.service': {
    yes: ['Sie gewähren uns eine Lizenz, Ihre Inhalte zu speichern.'],
    no: ['Wir gewähren Ihnen eine Lizenz zur Nutzung der Inhalte.'],
  },
  'liability.limit': {
    yes: [
      'Eine weitergehende Haftung ist ausgeschlossen.',
      'Wir haften nicht für den Verlust Ihrer Daten.',
      'Wir übernehmen keine Verantwortung für Schäden durch Ausfälle.',
    ],
    no: [
      'Wir haften unbeschränkt für Vorsatz.',
      'Die Haftung nach dem Produkthaftungsgesetz bleibt unberührt.',
      'Der Nutzer haftet nicht für Schäden, die er nicht verursacht hat.',
    ],
  },
  'liability.indemnity': {
    yes: [
      'Der Nutzer stellt uns von sämtlichen Ansprüchen Dritter frei.',
      'Sie verpflichten sich, uns von allen Schäden freizustellen.',
    ],
    no: ['Wir stellen Sie von Ansprüchen Dritter frei.'],
  },
  'disputes.arbitration': {
    yes: ['Alle Streitigkeiten werden durch ein verbindliches Schiedsverfahren beigelegt.'],
    no: ['Wir nehmen nicht an einem Schiedsverfahren teil.'],
  },
  'disputes.class-waiver': {
    yes: ['Sie verzichten auf die Teilnahme an einer Sammelklage.'],
    no: ['Informationen zur Sammelklage finden Sie beim Bundesamt für Justiz.'],
  },
  'disputes.forum': {
    yes: ['Ausschließlicher Gerichtsstand ist Berlin.'],
    no: [
      'Ausschließlicher Gerichtsstand ist Berlin, wenn der Kunde Kaufmann ist.',
      'Wir nehmen nicht an Verfahren vor einer Verbraucherschlichtungsstelle teil.',
    ],
  },
  'termination.account': {
    yes: [
      'Wir können Ihr Konto sperren.',
      'Der Anbieter ist berechtigt, den Zugang des Nutzers zu sperren.',
    ],
    no: [
      'Sie können Ihr Konto jederzeit kündigen.',
      'Der Nutzer hat das Recht, den Vertrag zu kündigen.',
      'Wenn dein Konto gelöscht wird, werden diese Daten anonymisiert.',
      'Der Vertrag wird mit der Bestellbestätigung geschlossen.',
    ],
  },
  'changes.terms': {
    yes: ['Wir behalten uns vor, diese Nutzungsbedingungen zu ändern.'],
    no: ['Änderungen dieser Vereinbarung bedürfen der Schriftform und werden bestätigt.'],
  },
  'rights.waiver': {
    yes: ['Sie verzichten auf Ihr Widerrufsrecht.'],
    no: ['Sie haben ein gesetzliches Widerrufsrecht von 14 Tagen.'],
  },
};

describe('German rules', () => {
  it('cover every finding with the levels and reasons of the English rules', () => {
    expect(GERMAN_RULES.map(({ id }) => id)).toEqual(RULES.map(({ id }) => id));
    expect(Object.keys(CASES)).toEqual(RULES.map(({ id }) => id));
    for (const [index, rule] of GERMAN_RULES.entries()) {
      const english = RULES[index];
      expect(rule.start).toBe(english?.start);
      for (const list of ['raise', 'lower'] as const) {
        const reasons = english?.[list].map(({ reason }) => reason);
        for (const { reason } of rule[list]) expect(reasons).toContain(reason);
      }
    }
  });

  it.each(Object.entries(CASES).flatMap(([id, { yes }]) => yes.map((text) => [id, text])))(
    '%s finds: %s',
    (id, text) => {
      expect(ids(text)).toContain(id);
    },
  );

  it.each(Object.entries(CASES).flatMap(([id, { no }]) => no.map((text) => [id, text])))(
    '%s ignores: %s',
    (id, text) => {
      expect(ids(text)).not.toContain(id);
    },
  );

  it.each([
    ['Wir können Ihr Konto jederzeit ohne Angabe von Gründen sperren.', 'high'],
    ['Wir können Ihr Konto bei Verstößen sperren.', 'medium'],
    ['Die Haftung ist auf 50 € begrenzt.', 'high'],
    ['Die Haftung ist auf 5.000 € begrenzt.', 'medium'],
    ['Wir können die Preise nur mit Ihrer ausdrücklichen Zustimmung ändern.', 'low'],
    ['Der Nutzer stellt uns bei schuldhaften Verstößen von Ansprüchen Dritter frei.', 'medium'],
  ])('rates: %s', (text, severity) => {
    expect(run(text)[0]?.severity).toBe(severity);
  });

  it('does not stop at abbreviations, and quotes the original words', () => {
    const text = 'Wir können Ihr Konto z. B. bei Verstößen gem. Nr. 5 dieser AGB sperren.';
    const [finding] = run(text);
    const span = finding?.evidence[0];
    expect(span && text.slice(span.start, span.end)).toBe(text);
  });

  it('reads English and German clauses in one text', () => {
    const text =
      'We may close your account at any time without notice.\n\nEine weitergehende Haftung von uns ist ausgeschlossen.';
    expect(ids(text)).toEqual(['termination.account', 'liability.limit']);
  });
});
