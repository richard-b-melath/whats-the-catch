import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Panel } from './Panel.tsx';
import './panel.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
const tabId = Number(new URLSearchParams(location.search).get('tab'));
createRoot(root).render(
  <StrictMode>
    <Panel tabId={tabId} />
  </StrictMode>,
);
