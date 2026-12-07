import Link from 'next/link';
import { LanguageToggle } from '@/components/LanguageToggle';
import { HeaderLogout } from '@/components/HeaderLogout';
import { WorkerPaymentTotals } from '@/components/BookingPayment';
import { WorkerEarnings } from '@/components/worker/WorkerEarnings';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';

export default function WorkerEarningsPage() {
  if (!supabaseAuthEnabled) return <WorkerEarnings />;
  return <main className="mx-auto max-w-3xl space-y-5 p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link href="/worker/dashboard" className="text-cyan">← Dashboard / ڈیش بورڈ</Link>
      <div className="flex items-center gap-2"><LanguageToggle /><HeaderLogout /></div>
    </div>
    <h1 className="text-2xl font-bold">Earnings / آمدنی</h1>
    <WorkerPaymentTotals />
    <Link href="/worker/jobs" className="text-cyan">View jobs / کام دیکھیں</Link>
  </main>;
}
