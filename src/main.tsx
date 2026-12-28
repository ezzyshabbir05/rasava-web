import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Preferences } from '@/components/kino/preferences';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import '@fontsource-variable/figtree';
import './styles.css';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Preferences>
      <ErrorBoundary scope="app">
        <App />
      </ErrorBoundary>
    </Preferences>
  </StrictMode>,
);
