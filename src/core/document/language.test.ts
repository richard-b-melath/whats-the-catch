import { describe, expect, it } from 'vitest';
import { clauseLanguage, languageOf } from './language.ts';

describe('languageOf', () => {
  it.each([
    'We may close your account at any time.',
    'YOU AGREE THAT OUR LIABILITY TO YOU IS LIMITED TO THE AMOUNT YOU PAID.',
  ])('accepts: %s', (text) => {
    expect(languageOf(text)).toBe('en');
  });

  it.each([
    'Nous pouvons fermer votre compte à tout moment sans préavis si vous ne respectez pas les conditions.',
    'Podemos cerrar su cuenta en cualquier momento y sin previo aviso si incumple estas condiciones.',
    'Wij kunnen uw account op elk moment sluiten of opschorten zonder voorafgaande kennisgeving.',
    '我们可以随时关闭您的帐户，恕不另行通知。',
    '1234 --- 5678',
  ])('does not know: %s', (text) => {
    expect(languageOf(text)).toBeUndefined();
  });

  it('knows German', () => {
    expect(
      languageOf('Wir können Ihr Konto jederzeit kündigen, wenn Sie gegen die Regeln verstoßen.'),
    ).toBe('de');
  });

  it('reads each clause in its own language', () => {
    expect(clauseLanguage('Wir haften nicht für die Folgen.', 'en')).toBe('de');
    expect(clauseLanguage('You agree that we may close your account.', 'de')).toBe('en');
    expect(clauseLanguage('Liability', 'de')).toBe('de');
  });
});
