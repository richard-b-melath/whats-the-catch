import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.tsx';
import { ErrorBoundary } from './app/ErrorBoundary.tsx';
import { applyTheme, initialTheme } from './app/theme.ts';
import './styles/base.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const theme = initialTheme();
applyTheme(theme);

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App initialTheme={theme} />
    </ErrorBoundary>
  </StrictMode>,
);
