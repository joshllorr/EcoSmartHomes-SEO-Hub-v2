import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import * as Sentry from '@sentry/react';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { formatSentryRelease } from './utils/sentryRelease';
import './index.css';

if (
  import.meta.env.VITE_SENTRY_DSN &&
  typeof import.meta.env.VITE_SENTRY_DSN === 'string' &&
  import.meta.env.VITE_SENTRY_DSN.startsWith('http') &&
  !import.meta.env.VITE_SENTRY_DSN.includes('MY_SENTRY_DSN')
) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE || 'development',
    release: formatSentryRelease(import.meta.env.VITE_SENTRY_RELEASE),
    integrations: [],
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary sectionName="Application Root">
      <HashRouter>
        <App />
      </HashRouter>
    </ErrorBoundary>
  </StrictMode>,
);
