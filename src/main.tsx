import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { Theme } from '@astryxdesign/core/theme';
import { defaultThemeSlug, themes } from './astryx-themes.ts';
import { ThemeModeProvider, useThemeMode } from './lib/theme.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './styles.css';
import App from './App.tsx';

function ThemedRoot() {
  const { mode } = useThemeMode();
  return (
    <Theme theme={themes[defaultThemeSlug]} mode={mode}>
      <LayerProvider toast={{ position: 'topEnd', maxVisible: 3 }}>
        <ErrorBoundary scope="app">
          <App />
        </ErrorBoundary>
      </LayerProvider>
    </Theme>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeModeProvider>
      <ThemedRoot />
    </ThemeModeProvider>
  </StrictMode>,
);
