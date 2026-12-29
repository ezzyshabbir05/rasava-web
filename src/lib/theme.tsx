import { Moon, Sun } from '@/components/icons';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { colorSchemePreference } from '@/components/kino/preferences';

export type ColorMode = 'light' | 'dark';

export function useThemeMode() {
  const [mode, setMode] = useState<ColorMode>(() =>
    colorSchemePreference.get().resolved === 'dark' ? 'dark' : 'light',
  );

  useEffect(() => {
    return colorSchemePreference.subscribe((state) => {
      setMode(state.resolved === 'dark' ? 'dark' : 'light');
    });
  }, []);

  const toggleMode = () => {
    const next: ColorMode = mode === 'dark' ? 'light' : 'dark';
    colorSchemePreference.set(next);
  };

  return { mode, toggleMode };
}

export function ThemeToggleButton() {
  const { mode, toggleMode } = useThemeMode();
  const isDark = mode === 'dark';
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggleMode}
    >
      {isDark ? <Sun /> : <Moon />}
    </Button>
  );
}
