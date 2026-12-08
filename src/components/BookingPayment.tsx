'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/contexts/LanguageProvider';
import { getSupabaseBrowserClient } from '@/lib/supabaseBrowser';

type Payment = { customer_done: boolean; worker_done: boolean };

export function BookingPayment({ bookingId, worker = false }: { bookingId: string; worker?: boolean }) {
  const { language } = useT();
  const ur = language === 'ur';
  const [payment, setPayment] = useState<Payment | null>();
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    let active = true;
    const load = async () => {
      const { data, error } = await client.from('booking_payments')
        .select('customer_done, worker_done').eq('booking_id', bookingId).maybeSingle<Payment>();
      if (!active) return;
      setError(Boolean(error));
      if (!error) setPayment(data);
    };
    void load();
    window.addEventListener('focus', load);
    return () => {
      active = false;
      window.removeEventListener('focus', load);
    };
  }, [bookingId, refresh]);

  async function save(done: boolean) {
    const client = getSupabaseBrowserClient();
    if (!client || saving) return;
    setSaving(true);
    setError(false);
    try {
      const { error } = await client.rpc('set_booking_payment_status', { target_id: bookingId, is_done: done });
      if (error) throw error;
      setPayment(current => ({
        customer_done: worker ? current?.customer_done ?? false : done,
        worker_done: worker ? done : current?.worker_done ?? false,
      }));
      setRefresh(value => value + 1);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  const myStatus = worker ? payment?.worker_done : payment?.customer_done;
  const awaitingCustomer = worker && !payment?.customer_done;
  const canEdit = payment !== undefined && !awaitingCustomer;
  const doneLabel = worker ? (ur ? 'وصول ہو گئی' : 'Received') : (ur ? 'مکمل' : 'Done');
  const actionLabel = myStatus
    ? (ur ? 'زیر التوا کریں' : 'Mark as pending')
    : worker ? (ur ? 'ادائیگی وصول ہو گئی' : 'Mark payment received')
      : (ur ? 'مکمل کریں' : 'Mark payment done');
  const paymentDone = Boolean(payment?.customer_done && payment.worker_done);
  const awaitingConfirmation = awaitingCustomer
    ? (ur ? 'صارف کی تصدیق باقی ہے۔' : 'Waiting for the customer to mark payment done.')
    : (ur ? 'کاریگر کی تصدیق باقی ہے۔' : 'Waiting for the worker to confirm receipt.');

  return <section className="my-3 space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">{ur ? 'ادائیگی' : 'Payment'}</h3>
      {payment !== undefined && <span role="status" className={`rounded-full px-2.5 py-1 text-xs font-semibold ${paymentDone ? 'bg-emerald-400/10 text-emerald-200' : 'bg-amber-400/10 text-amber-200'}`}>
        {paymentDone ? doneLabel : (ur ? 'زیر التوا' : 'Pending')}
      </span>}
    </div>
    {error && <p role="alert">{ur ? 'ادائیگی کی حالت دستیاب نہیں۔' : 'Could not load or save payment status.'} <button type="button" className="underline" onClick={() => setRefresh(value => value + 1)}>{ur ? 'دوبارہ کوشش کریں' : 'Retry'}</button></p>}
    {payment === undefined && !error && <p>{ur ? 'لوڈ ہو رہا ہے…' : 'Loading payment…'}</p>}
    {payment !== undefined && (awaitingCustomer || (!worker && myStatus && !paymentDone)) && <p className="text-xs text-white/65">{awaitingConfirmation}</p>}
    {canEdit && <button className={myStatus ? 'text-xs font-semibold text-cyan underline underline-offset-4 disabled:opacity-50' : 'fx-primary-btn'} type="button" disabled={saving} onClick={() => void save(!myStatus)}>
      {actionLabel}
    </button>}
  </section>;
}

export function WorkerPaymentTotals() {
  const { language } = useT();
  const ur = language === 'ur';
  const [totals, setTotals] = useState<{received: number; pending: number} | null>();
  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    let active = true;
    async function load() {
      const { data, error } = await client!.rpc('get_my_payment_totals')
        .single<{received: number; pending: number}>();
      if (active) setTotals(error ? null : data);
    }
    void load();
    window.addEventListener('focus', load);
    return () => {
      active = false;
      window.removeEventListener('focus', load);
    };
  }, []);
  if (totals === undefined) return <p>{ur ? 'آمدنی لوڈ ہو رہی ہے…' : 'Loading earnings…'}</p>;
  if (totals === null) return <p role="alert">{ur ? 'آمدنی دستیاب نہیں۔' : 'Earnings are unavailable.'}</p>;
  return <dl className="fx-worker-payment-cards grid grid-cols-2 gap-3">
    <div className="fx-worker-payment-card">
      <dt>{ur ? 'وصول شدہ' : 'Payments done'}</dt>
      <dd>{totals.received}</dd>
    </div>
    <div className="fx-worker-payment-card">
      <dt>{ur ? 'تصدیق باقی ہے' : 'Payments pending'}</dt>
      <dd>{totals.pending}</dd>
    </div>
  </dl>;
}
