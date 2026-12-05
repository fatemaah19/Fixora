'use client';

import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useT } from '@/contexts/LanguageProvider';
import { trades } from '@/lib/mockData';
import { getSupabaseBrowserClient } from '@/lib/supabaseBrowser';
import type { TradeId } from '@/lib/types';

type Application = {
  worker_id: string;
  full_name: string | null;
  email: string;
  requested_trade: TradeId;
};

export function CloudAdminWorkers() {
  const { language } = useT();
  const ur = language === 'ur';
  const [applications, setApplications] = useState<Application[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [approving, setApproving] = useState<string | null>(null);
  const [approval, setApproval] = useState<'success' | 'failed' | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const result = await getSupabaseBrowserClient()?.rpc('list_pending_worker_applications').overrideTypes<Application[], { merge: false }>();
      if (!active) return;
      if (!result || result.error || !Array.isArray(result.data)) setLoadFailed(true);
      else setApplications(result.data);
    })();
    return () => { active = false; };
  }, []);

  async function approve(worker: Application) {
    setApproving(worker.worker_id);
    setApproval(null);
    try {
      const result = await getSupabaseBrowserClient()?.rpc('approve_worker_application', {
        target_id: worker.worker_id,
        target_trade: worker.requested_trade,
      });
      if (!result || result.error) {
        setApproval('failed');
        return;
      }
      setApplications((current) => current?.filter((item) => item.worker_id !== worker.worker_id) ?? []);
      setApproval('success');
    } finally {
      setApproving(null);
    }
  }

  return (
    <div className="grid gap-5 sm:gap-6">
      <section className="rounded-3xl border border-cyan/10 bg-[radial-gradient(ellipse_at_top_left,_rgba(83,217,247,0.11),_transparent_54%),linear-gradient(120deg,_rgba(20,30,54,0.98),_rgba(13,18,32,0.9))] p-5 sm:p-7">
        <h1 className="text-2xl font-bold sm:text-3xl">{ur ? 'کاریگروں کی درخواستیں' : 'Worker applications'}</h1>
        <p className="mt-2 text-sm text-white/55">{ur ? 'کاریگروں کے کام کی قسم دیکھیں اور درخواست منظور کریں۔' : 'Review each worker’s requested trade before approving their account.'}</p>
      </section>

      {loadFailed && <p role="alert">{ur ? 'درخواستیں لوڈ نہیں ہو سکیں۔ صفحہ دوبارہ لوڈ کریں۔' : 'Could not load applications. Reload the page to retry.'}</p>}
      {!loadFailed && applications === null && <p role="status">{ur ? 'درخواستیں لوڈ ہو رہی ہیں…' : 'Loading applications…'}</p>}
      {approval === 'success' && <p role="status" className="text-emerald-200">{ur ? 'درخواست منظور ہو گئی۔' : 'Worker approved.'}</p>}
      {approval === 'failed' && <p role="alert">{ur ? 'درخواست منظور نہیں ہو سکی۔ صفحہ دوبارہ لوڈ کریں۔' : 'Could not approve this application. Reload the page to check its current status.'}</p>}
      {applications?.length === 0 && <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-white/55">{ur ? 'کوئی درخواست زیر التوا نہیں ہے۔' : 'No pending worker applications.'}</p>}
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
        {applications?.map((worker) => {
          const trade = trades.find((item) => item.id === worker.requested_trade);
          return (
            <article key={worker.worker_id} className="min-w-0 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 sm:p-5">
              <h2 className="break-words text-sm font-bold">{worker.full_name || worker.email}</h2>
              <p className="mt-1 break-words text-xs text-white/55"><bdi>{worker.email}</bdi></p>
              <p className="mt-3 text-sm text-white/70">{ur ? trade?.labelUr : trade?.label}</p>
              <button type="button" disabled={approving !== null} onClick={() => void approve(worker)} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-300/10 px-3 text-xs font-bold text-emerald-200 hover:bg-emerald-300/20 disabled:opacity-50">
                <Check size={15} />
                {approving === worker.worker_id ? (ur ? 'منظور ہو رہی ہے…' : 'Approving…') : (ur ? 'منظور کریں' : 'Approve')}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
