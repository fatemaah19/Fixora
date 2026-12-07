'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { useAuth } from '@/contexts/AuthProvider';
import { useT } from '@/contexts/LanguageProvider';
import { TopBar } from '@/components/TopBar';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
export default function DashboardLayout({children}:{children:React.ReactNode}) {
  const {session,ready,logout}=useAuth(); const router=useRouter();
  const {t}=useT();
  useEffect(()=>{if(ready&&!session)router.replace('/login');else if(ready&&session&&session.role!=='user')router.replace(`/${session.role}/dashboard`)},[ready,session,router]);
  if(!ready||!session||session.role!=='user')return <div className="flex min-h-screen items-center justify-center text-sm text-muted">Loading FIXORA…</div>;
  if (session.pendingWorker) return (
    <main className="mx-auto max-w-5xl px-4 py-5 sm:px-8">
      <TopBar />
      <GlassCard className="mx-auto mt-10 max-w-xl space-y-4">
        <h1 className="text-3xl font-bold">{t('signup.pendingTitle')}</h1>
        <p className="text-muted">{t('signup.workerApproval')}</p>
        <Button type="button" onClick={logout}>{t('signup.signOut')}</Button>
      </GlassCard>
    </main>
  );
  return <DashboardShell>{children}</DashboardShell>;
}
