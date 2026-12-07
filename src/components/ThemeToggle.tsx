'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useT } from '@/contexts/LanguageProvider';

const key = 'fixora-theme';
const change = 'fixora:theme-changed';
let temporaryTheme: 'light' | 'dark' | undefined;

function readTheme() {
  if (temporaryTheme) return temporaryTheme;
  try { return localStorage.getItem(key) === 'light' ? 'light' : 'dark'; }
  catch { return 'dark'; }
}

function subscribe(onChange: () => void) {
  window.addEventListener(change, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(change, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function ThemeToggle() {
  const { language } = useT();
  const theme = useSyncExternalStore(subscribe, readTheme, () => 'dark');
  const light = theme === 'light';
  const label = language === 'ur' ? 'روشن موڈ' : 'Light mode';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function toggle() {
    const next = light ? 'dark' : 'light';
    try {
      localStorage.setItem(key, next);
      temporaryTheme = undefined;
    } catch { temporaryTheme = next; }
    document.documentElement.dataset.theme = next;
    window.dispatchEvent(new Event(change));
  }

  return <button type="button" aria-label={label} aria-pressed={light}
    title={language === 'ur' ? (light ? 'گہرا موڈ' : 'روشن موڈ') : (light ? 'Switch to dark mode' : 'Switch to light mode')}
    onClick={toggle} className="inline-grid size-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/5 text-cyan hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-cyan">
    {light ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
  </button>;
}
