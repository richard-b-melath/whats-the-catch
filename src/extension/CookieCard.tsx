import { readBanner, type CookieBanner, type CookieUse } from '../core/document/cookies.ts';
import { ChevronIcon } from './icons.tsx';

const SHAPES: Record<CookieUse, string> = {
  ads: 'M4 9.5v5h3.5L14 18V6L7.5 9.5zM17 9.3a4 4 0 0 1 0 5.4',
  profile:
    'M12 4.5a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2zM5 19.5c.6-3.6 3.4-5.2 7-5.2s6.4 1.6 7 5.2',
  partners:
    'M6.5 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM17.5 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM17.5 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8.8 10.9l6.4-3.2M8.8 13.1l6.4 3.2',
  statistics: 'M5 19V11M12 19V5M19 19v-5',
  abroad:
    'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM4 12h16M12 4c2.6 2.4 3.4 5 3.4 8s-.8 5.6-3.4 8c-2.6-2.4-3.4-5-3.4-8s.8-5.6 3.4-8z',
};

/** What saying yes to the page's cookie pop-up means. It never clicks anything there. */
export function CookieCard({ banner }: { banner: CookieBanner }) {
  const { uses, refuse, options } = readBanner(banner);
  return (
    <section aria-labelledby="cookies">
      <h2 id="cookies">If you accept the cookies</h2>
      {uses.length === 0 ? (
        <p>The pop-up doesn’t clearly say what they are used for.</p>
      ) : (
        <ul className="card rows">
          {uses.map(({ use, title, quote }) => (
            <li key={use}>
              <details>
                <summary>
                  <svg
                    viewBox="0 0 24 24"
                    className="use"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d={SHAPES[use]} />
                  </svg>
                  <span className="row-text">
                    <strong>{title}</strong>
                  </span>
                  <ChevronIcon />
                </summary>
                <div className="details quote">
                  <blockquote>
                    <span>{quote}</span>
                  </blockquote>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      <p className="card choice">
        {refuse ? (
          <>
            To refuse, choose <strong>{refuse}</strong>
          </>
        ) : options ? (
          <>
            No refuse button here. Look under <strong>{options}</strong>
          </>
        ) : (
          'No refuse button found in this pop-up.'
        )}
      </p>
    </section>
  );
}
