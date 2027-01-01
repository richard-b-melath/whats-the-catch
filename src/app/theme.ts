export type Theme = 'light' | 'dark';

// Same key and values as the original app, so returning visitors keep their choice.
const STORAGE_KEY = 'darkMode';

export function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) return saved === 'true' ? 'dark' : 'light';
  } catch {
    // Storage can be blocked by browser settings. Fall back to the system theme.
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(theme === 'dark'));
  } catch {
    // The theme still applies for this visit.
  }
}
