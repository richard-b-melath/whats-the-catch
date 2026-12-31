import { useState } from 'react';
import { applyTheme, saveTheme, type Theme } from './theme.ts';

export function App({ initialTheme }: { initialTheme: Theme }) {
  const [theme, setTheme] = useState(initialTheme);

  function changeTheme(dark: boolean) {
    const next = dark ? 'dark' : 'light';
    setTheme(next);
    applyTheme(next);
    saveTheme(next);
  }

  return (
    <div className="container">
      <header>
        <label className="theme-switch">
          Dark mode
          <input
            type="checkbox"
            role="switch"
            checked={theme === 'dark'}
            onChange={(event) => {
              changeTheme(event.target.checked);
            }}
          />
        </label>
        <h1 className="logo">Terms Analyzer</h1>
        <p className="subtitle">Understand before you agree.</p>
      </header>

      <main className="card">
        <h2>Analysis isn’t available yet</h2>
        <p>
          We’re rebuilding Terms Analyzer to check agreements inside your browser. You can’t paste
          or upload an agreement in this version.
        </p>
      </main>

      <footer>Terms Analyzer provides information, not legal advice.</footer>
    </div>
  );
}
