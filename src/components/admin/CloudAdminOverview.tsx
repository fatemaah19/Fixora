'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useT } from '@/contexts/LanguageProvider';
import { getSupabaseBrowserClient } from '@/lib/supabaseBrowser';

type Overview = Record<'customers' | 'workers' | 'applications' | 'bookings' | 'completed' | 'paid', number>;
type Customer = { id: string; full_name: string; created_at: string; verified: boolean };
type Result = Overview | Customer[];

export function CloudAdminOverview({ users = false }: { users?: boolean }) {
  const { language } = useT();
  const ur = language === 'ur';
  const [page, setPage] = useState(0);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ page: number; retry: number; data: Result | null }>();
  const data = result?.page === page && result.retry === retry ? result.data : undefined;

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    let current = true;
    void (async () => {
      try {
        const { data, error } = await client.rpc('get_fixora_admin_view', { customer_page: users ? page : null });
        if (current) setResult({ page, retry, data: error ? null : data as Result });
      } catch {
        if (current) setResult({ page, retry, data: null });
      }
    })();
    return () => { current = false; };
  }, [users, page, retry]);

  const labels = ur
    ? { customers: 'صارفین', workers: 'منظور شدہ کاریگر', applications: 'زیر التوا درخواستیں', bookings: 'بکنگز', completed: 'مکمل کام', paid: 'مکمل ادائیگیاں' }
    : { customers: 'Customers', workers: 'Approved workers', applications: 'Pending applications', bookings: 'Bookings', completed: 'Completed jobs', paid: 'Payments done' };

  return <section className="w-full space-y-5">
    <header className="rounded-2xl border border-cyan/15 bg-cyan/5 p-5 sm:p-7">
      <h1 className="text-2xl font-bold">{users ? labels.customers : (ur ? 'ایڈمن جائزہ' : 'Admin overview')}</h1>
    </header>
    {data === undefined && <p role="status">{ur ? 'لوڈ ہو رہا ہے…' : 'Loading…'}</p>}
    {data === null && <p role="alert">{ur ? 'معلومات دستیاب نہیں۔' : 'Could not load admin data.'} <button className="text-cyan underline" type="button" onClick={() => setRetry(value => value + 1)}>{ur ? 'دوبارہ کوشش کریں' : 'Retry'}</button></p>}
    {data && !Array.isArray(data) && <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {(Object.keys(labels) as Array<keyof Overview>).map(key => <div key={key} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
        <dt className="text-sm text-white/70">{labels[key]}</dt>
        <dd className="mt-2 text-2xl font-bold">{data[key].toLocaleString('en-PK')}</dd>
      </div>)}
    </dl>}
    {!users && <nav className="flex flex-wrap gap-4 text-sm text-cyan">
      <Link href="/admin/users">{ur ? 'صارفین دیکھیں' : 'View customers'}</Link>
      <Link href="/admin/workers">{ur ? 'کاریگروں کی درخواستیں' : 'Worker applications'}</Link>
    </nav>}
    {Array.isArray(data) && <>
      {data.length === 0 ? <p>{ur ? 'کوئی صارف نہیں ملا۔' : 'No customers found.'}</p> :
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-start text-sm">
            <thead className="bg-white/5"><tr>
              <th scope="col" className="p-3 text-start">{ur ? 'نام' : 'Name'}</th>
              <th scope="col" className="p-3 text-start">{ur ? 'رجسٹریشن' : 'Registered'}</th>
              <th scope="col" className="p-3 text-start">{ur ? 'اکاؤنٹ' : 'Account'}</th>
            </tr></thead>
            <tbody>{data.slice(0, 25).map(customer => <tr key={customer.id} className="border-t border-white/10">
              <td className="p-3">{customer.full_name || (ur ? 'بے نام صارف' : 'Unnamed customer')}</td>
              <td className="p-3">{new Date(customer.created_at).toLocaleDateString(ur ? 'ur-PK' : 'en-PK', { timeZone: 'Asia/Karachi' })}</td>
              <td className="p-3">{customer.verified ? (ur ? 'تصدیق شدہ' : 'Verified') : (ur ? 'تصدیق باقی ہے' : 'Unverified')}</td>
            </tr>)}</tbody>
          </table>
        </div>}
      <div className="flex gap-4 text-sm text-cyan">
        <button className="disabled:opacity-40" type="button" disabled={page === 0} onClick={() => setPage(value => value - 1)}>{ur ? 'پچھلا' : 'Previous'}</button>
        <button className="disabled:opacity-40" type="button" disabled={data.length <= 25} onClick={() => setPage(value => value + 1)}>{ur ? 'اگلا' : 'Next'}</button>
      </div>
    </>}
  </section>;
}
