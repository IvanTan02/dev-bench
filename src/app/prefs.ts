import { useEffect } from 'react';
import { useAppState } from '@/lib/usePersistentState';

export type ThemePref = 'system' | 'light' | 'dark';

export function useTheme() {
  const [theme, setTheme] = useAppState<ThemePref>('theme', 'system');
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
  }, [theme]);
  return [theme, setTheme] as const;
}

export const usePins = () => useAppState<string[]>('pinned', []);
export const useLastTool = () => useAppState<string | null>('lastTool', null);
