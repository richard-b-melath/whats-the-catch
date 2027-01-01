import { expect, it } from 'vitest';
import { looksLikeAgreement } from './agreement.ts';
import { kindOf, relatedLinks } from './kind.ts';

const link = (text: string, url: string) => ({ text, url });

it('tells the kinds of agreement apart', () => {
  expect(kindOf('Cookie Policy')).toBe('cookies');
  expect(kindOf('Privacy and cookies')).toBe('cookies');
  expect(kindOf('Privacy Notice')).toBe('privacy');
  expect(kindOf('Terms & Conditions')).toBe('terms');
  expect(kindOf('Careers')).toBeUndefined();
});

it('picks one link for each kind, only from the same site', () => {
  const links = [
    link('Privacy', 'https://policies.google.com/privacy'),
    link('Cookies', 'https://www.acme.co.uk/cookies'),
    link('Privacy centre', 'https://www.acme.co.uk/centre'),
    link('Privacy Policy', 'https://legal.acme.co.uk/privacy'),
    link('Terms', 'https://www.acme.co.uk/terms'),
    link('Terms', 'https://www.other.co.uk/terms'),
  ];
  const names = (covered: ('terms' | 'privacy')[] = []) =>
    relatedLinks(links, 'www.acme.co.uk', covered).map(({ url }) => new URL(url).href);
  expect(names()).toEqual([
    'https://www.acme.co.uk/terms',
    'https://legal.acme.co.uk/privacy',
    'https://www.acme.co.uk/cookies',
  ]);
  expect(names(['terms', 'privacy'])).toEqual(['https://www.acme.co.uk/cookies']);
});

it('recognises a cookie policy but not a page with a cookie banner', () => {
  const policy =
    'Cookies are small text files. We use cookies to remember you. Advertising cookies follow you on other sites. You can block cookies in your browser. ';
  expect(looksLikeAgreement(policy.repeat(4))).toBe(true);
  const banner = 'We use cookies to improve the site. ';
  expect(looksLikeAgreement(banner + 'Chop the onions and wait for the soup. '.repeat(20))).toBe(
    false,
  );
});
