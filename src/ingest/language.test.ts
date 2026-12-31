import { describe, expect, it } from 'vitest';
import { looksEnglish } from './language.ts';

describe('looksEnglish', () => {
  it.each([
    'We may close your account at any time.',
    'YOU AGREE THAT OUR LIABILITY TO YOU IS LIMITED TO THE AMOUNT YOU PAID.',
  ])('accepts: %s', (text) => {
    expect(looksEnglish(text)).toBe(true);
  });

  it.each([
    'Wir können Ihr Konto jederzeit ohne Vorankündigung kündigen, wenn Sie gegen diese Bedingungen verstoßen.',
    'Nous pouvons fermer votre compte à tout moment sans préavis si vous ne respectez pas les conditions.',
    'Podemos cerrar su cuenta en cualquier momento y sin previo aviso si incumple estas condiciones.',
    'Wij kunnen uw account op elk moment sluiten of opschorten zonder voorafgaande kennisgeving.',
    '我们可以随时关闭您的帐户，恕不另行通知。',
    '1234 --- 5678',
  ])('flags: %s', (text) => {
    expect(looksEnglish(text)).toBe(false);
  });
});
