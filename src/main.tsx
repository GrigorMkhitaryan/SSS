// Fix for timer function conflicts in web-based development environments
const originalSetTimeout = globalThis.setTimeout;
const originalSetInterval = globalThis.setInterval;
globalThis.setTimeout = originalSetTimeout;
globalThis.setInterval = originalSetInterval;

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './sentry';
import './logrocket';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
