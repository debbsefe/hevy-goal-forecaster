import { useState } from 'react';
import { readTheme, setTheme, type Theme } from '../lib/theme.ts';

/** The chosen theme, and changing it. */
export function useTheme() {
  const [theme, setState] = useState(readTheme);
  const change = (next: Theme) => {
    setTheme(next);
    setState(next);
  };
  return [theme, change] as const;
}
