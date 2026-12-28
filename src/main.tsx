import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Preferences } from '@/components/kino/preferences';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useThemeMode } from '@/lib/theme';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import '@fontsource-variable/figtree';
import './styles.css';
import App from './App.tsx';

function ThemedToaster() {
  const { mode } = useThemeMode();
  return <Toaster theme={mode} position="bottom-right" offset={{ bottom: 132, right: 20 }} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Preferences>
      <TooltipProvider>
        <ErrorBoundary scope="app">
          <App />
        </ErrorBoundary>
      </TooltipProvider>
      <ThemedToaster />
    </Preferences>
  </StrictMode>,
);
