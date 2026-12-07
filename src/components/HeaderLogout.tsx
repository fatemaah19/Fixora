'use client';

import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthProvider';
import { useT } from '@/contexts/LanguageProvider';

export function HeaderLogout() {
  const router = useRouter();
  const { logout } = useAuth();
  const { language } = useT();
  const label = language === 'ur' ? 'لاگ آؤٹ' : 'Log out';

  function handleLogout() {
    logout();
    router.replace('/login');
  }

  return <button type="button" aria-label={label} onClick={handleLogout} className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-2 text-xs font-semibold text-white/60 transition hover:bg-white/[0.06] hover:text-white sm:px-3">
    <LogOut size={16} className="sm:hidden" aria-hidden="true" />
    <span className="hidden sm:inline">{label}</span>
  </button>;
}
