'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { CalendarClock, History, Plus, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthProvider';
import { useT } from '@/contexts/LanguageProvider';
import { readPassportRecords, savePassportRecord, type PassportRecord } from '@/lib/homePassport';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';

const initialFields = {
  applicant_name: '', checked_by: '',
  work_date: '', service_provider: '', work_description: '',
};

const en = {
  title: 'Home Passport',
  subtitle: 'Keep a record of when work was done, who did it, and what they did.',
  add: 'Add service record', save: 'Save record', saving: 'Saving…', close: 'Close',
  people: 'Applicant and checker', history: 'Work details',
  applicant_name: 'Applicant name', checked_by: 'Dispatcher / checked by',
  work_date: 'Date work was done',
  service_provider: 'Who did the work?', work_description: 'What work was done?',
  empty: 'No service records yet.', loading: 'Loading records…', invalid: 'Fill in all fields.',
  loadError: 'Could not load Home Passport records. Refresh to try again.',
  saveError: 'Could not save this record. Try again.',
};

const ur = {
  title: 'ہوم پاسپورٹ',
  subtitle: 'گھر کے کام، اس کی تاریخ اور کام کرنے والے کا ریکارڈ محفوظ کریں۔',
  add: 'کام کا ریکارڈ شامل کریں', save: 'ریکارڈ محفوظ کریں', saving: 'محفوظ ہو رہا ہے…', close: 'بند کریں',
  people: 'درخواست گزار اور تصدیق کرنے والا', history: 'کام کی تفصیلات',
  applicant_name: 'درخواست گزار کا نام', checked_by: 'ڈسپیچر / چیک کرنے والے کا نام',
  work_date: 'کام کروانے کی تاریخ',
  service_provider: 'کام کس نے کیا؟', work_description: 'کیا کام کروایا گیا؟',
  empty: 'ابھی کام کا کوئی ریکارڈ نہیں۔', loading: 'ریکارڈ لوڈ ہو رہے ہیں…', invalid: 'تمام خانے پُر کریں۔',
  loadError: 'ہوم پاسپورٹ کے ریکارڈ لوڈ نہیں ہو سکے۔ صفحہ دوبارہ کھولیں۔',
  saveError: 'ریکارڈ محفوظ نہیں ہو سکا۔ دوبارہ کوشش کریں۔',
};

export default function PassportPage() {
  const { session } = useAuth();
  const customerId = supabaseAuthEnabled ? session?.userId : 'demo';
  return <PassportHistory key={customerId} customerId={customerId} applicantName={session?.displayName} />;
}

function PassportHistory({ customerId, applicantName }: { customerId?: string; applicantName?: string }) {
  const { language } = useT();
  const copy = language === 'ur' ? ur : en;
  const [items, setItems] = useState<PassportRecord[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [fields, setFields] = useState(initialFields);
  const [recordId, setRecordId] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!customerId) return;
    let active = true;
    void readPassportRecords(customerId)
      .then(records => {
        if (!active) return;
        setItems(records);
        setLoadState('ready');
      })
      .catch(() => { if (active) setLoadState('error'); });
    return () => { active = false; };
  }, [customerId]);

  function openForm() {
    setFields({ ...initialFields, applicant_name: applicantName ?? '' });
    setError('');
    setRecordId(crypto.randomUUID());
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !recordId || !customerId) return;
    const record = {
      ...fields,
      id: recordId,
      applicant_name: fields.applicant_name.trim(),
      checked_by: fields.checked_by.trim(),
      service_provider: fields.service_provider.trim(),
      work_description: fields.work_description.trim(),
    };
    if (Object.values(record).some(value => !value)) {
      setError(copy.invalid);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const saved = await savePassportRecord(record);
      setItems(previous => [saved, ...previous.filter(item => item.id !== saved.id)]
        .sort((first, second) => second.work_date.localeCompare(first.work_date)));
      setRecordId(undefined);
    } catch {
      setError(copy.saveError);
    } finally {
      setSaving(false);
    }
  }

  const groups = [
    { label: copy.people, icon: ShieldCheck },
    { label: copy.history, icon: History },
  ];

  function input(field: keyof typeof fields, type = 'text') {
    return <label>{copy[field]}<input className="form-input" name={field} type={type} value={fields[field]} maxLength={type === 'text' ? 120 : undefined} onChange={event => setFields(current => ({ ...current, [field]: event.target.value }))} required /></label>;
  }

  return <div>
    <div className="fx-page-heading fx-heading-split">
      <div><span className="fx-eyebrow">HOME PASSPORT</span><h1>{copy.title}</h1><p>{copy.subtitle}</p></div>
      <button className="fx-primary-btn" type="button" onClick={openForm} disabled={loadState !== 'ready'}><Plus size={17} />{copy.add}</button>
    </div>
    <div className="fx-passport-summary">{groups.map(({ label, icon: Icon }) => <div key={label}><Icon size={26} /><span>{label}</span></div>)}</div>
    {loadState === 'loading' && <p role="status" className="fx-empty">{copy.loading}</p>}
    {loadState === 'error' && <p role="alert" className="fx-empty">{copy.loadError}</p>}
    {loadState === 'ready' && items.length === 0 && <p className="fx-empty">{copy.empty}</p>}
    <div className="fx-appliance-grid">{items.map(item => <article className="fx-appliance-card" key={item.id}>
      <div className="fx-appliance-art"><ShieldCheck size={32} /></div>
      <div className="fx-appliance-content">
        <h3 className="!text-base !font-extrabold">{item.applicant_name}</h3>
        <p className="!text-sm fx-passport-readable">
          {copy.checked_by} · <strong className="font-bold">{item.checked_by}</strong>
        </p>
        <div className="fx-history">
          <strong className="!text-xs !font-bold fx-passport-heading">{copy.history}</strong>
          <div className="fx-warranty-line fx-passport-date">
            <CalendarClock size={16} />
            <span className="!text-xs !font-semibold">
              {copy.work_date} · <time dateTime={item.work_date}>{item.work_date}</time>
            </span>
          </div>
          <p className="!text-sm !font-semibold fx-passport-readable">{item.service_provider}</p>
          <p className="whitespace-pre-wrap break-words !text-sm fx-passport-readable">{item.work_description}</p>
        </div>
      </div>
    </article>)}</div>
    {recordId && <div className="fx-modal-backdrop" onClick={() => { if (!saving) setRecordId(undefined); }}>
      <div className="fx-modal max-h-[90vh] overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="passport-record-title" onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape' && !saving) setRecordId(undefined); }}>
        <button className="fx-modal-close" type="button" aria-label={copy.close} onClick={() => setRecordId(undefined)} disabled={saving}>×</button>
        <h2 id="passport-record-title">{copy.add}</h2>
        <form className="fx-modal-form" onSubmit={add}>
          <fieldset className="grid gap-3" disabled={saving}>
            <legend className="mb-2 font-semibold">{copy.people}</legend>
            {input('applicant_name')}
            {input('checked_by')}
          </fieldset>
          <fieldset className="grid gap-3" disabled={saving}>
            <legend className="mb-2 font-semibold">{copy.history}</legend>
            {input('work_date', 'date')}
            {input('service_provider')}
            <label>{copy.work_description}<textarea className="form-input" name="work_description" rows={3} maxLength={1000} value={fields.work_description} onChange={event => setFields(current => ({ ...current, work_description: event.target.value }))} required /></label>
          </fieldset>
          {error && <p role="alert" className="text-coral">{error}</p>}
          <button className="fx-primary-btn full" type="submit" disabled={saving}>{saving ? copy.saving : copy.save}</button>
        </form>
      </div>
    </div>}
  </div>;
}
