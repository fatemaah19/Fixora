'use client';
import { ThemeToggle } from './ThemeToggle';
import { Languages } from 'lucide-react';
import { useT } from '@/contexts/LanguageProvider';
export function LanguageToggle() {
  const { language, setLanguage, t } = useT();
  return <div className="inline-flex shrink-0 items-center gap-1 sm:gap-2"><div className="inline-flex min-h-10 items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] p-1" aria-label="Language selector">
    <Languages className="ms-2 hidden h-4 w-4 sm:block text-cyan" aria-hidden="true" />
    <button type="button" onClick={() => setLanguage('en')} aria-pressed={language === 'en'} className={`min-h-8 rounded-full px-2 text-xs sm:px-3 sm:text-sm font-semibold transition ${language === 'en' ? 'bg-blue text-white' : 'text-muted hover:text-white'}`}>{t('common.english')}</button>
    <button type="button" onClick={() => setLanguage('ur')} aria-pressed={language === 'ur'} className={`min-h-8 rounded-full px-2 text-xs sm:px-3 sm:text-sm font-semibold transition ${language === 'ur' ? 'bg-blue text-white' : 'text-muted hover:text-white'}`}>{t('common.urdu')}</button>
  </div><ThemeToggle /></div>;
}
