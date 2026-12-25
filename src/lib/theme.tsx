import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Moon, Sun } from 'lucide-react';

export type ColorMode = 'light' | 'dark';

const STORAGE_KEY = 'rasava-orbit-theme-mode';

function readInitialMode(): ColorMode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage access errors
  }
  return 'light';
}

interface ThemeModeContextValue {
  mode: ColorMode;
  toggleMode: () => void;
}

const ThemeModeContext = createContext<ThemeModeContextValue | null>(null);

export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ColorMode>(readInitialMode);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  }, [mode]);

  const toggleMode = useCallback(() => {
    setMode((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const value = useMemo(() => ({ mode, toggleMode }), [mode, toggleMode]);
  return <ThemeModeContext.Provider value={value}>{children}</ThemeModeContext.Provider>;
}

export function useThemeMode(): ThemeModeContextValue {
  const ctx = useContext(ThemeModeContext);
  if (!ctx) throw new Error('useThemeMode must be used inside ThemeModeProvider');
  return ctx;
}

export function ThemeToggleButton({ size = 'sm', variant = 'ghost' }: { size?: 'sm' | 'md'; variant?: 'ghost' | 'secondary' }) {
  const { mode, toggleMode } = useThemeMode();
  const isDark = mode === 'dark';
  return (
    <IconButton
      icon={<Icon icon={isDark ? Sun : Moon} size="sm" />}
      label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      variant={variant}
      size={size}
      onClick={toggleMode}
    />
  );
}
