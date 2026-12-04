'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, BriefcaseBusiness, UserRound } from 'lucide-react';
import { TopBar } from '@/components/TopBar';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { useT } from '@/contexts/LanguageProvider';
import { useAuth } from '@/contexts/AuthProvider';
import { getSupabaseBrowserClient, supabaseAuthEnabled } from '@/lib/supabaseBrowser';

import { trades } from '@/lib/mockData';

export function AccountSignupForm({ worker = false }: { worker?: boolean }) {
  const { t, language } = useT();
  const { register } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [trade, setTrade] = useState('');
  const title = worker ? 'signup.createWorker' : 'signup.createUser';
  const Icon = worker ? BriefcaseBusiness : UserRound;
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || awaitingConfirmation) return;

    setError('');
    const fullName = name.trim();
    const emailAddress = email.trim();
    if (!fullName) {
      setError(t('signup.nameRequired'));
      return;
    }
    if (supabaseAuthEnabled && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress)) {
      setError(t('login.emailInvalid'));
      return;
    }
    if (!/^03\d{9}$/.test(phone)) {
      setError(t('signup.phoneInvalid'));
      return;
    }
    if (password.length < 6) {
      setError(t('signup.passwordHint'));
      return;
    }
    if (password !== confirm) {
      setError(t('signup.passwordMismatch'));
      return;
    }
    if (worker && !trades.some(option => option.id === trade)) {
      setError(t('signup.selectTrade'));
      return;
    }
    if (!supabaseAuthEnabled) {
      register('user', phone);
      router.push('/user/dashboard');
      return;
    }

    setSubmitting(true);
    try {
      const client = getSupabaseBrowserClient();
      if (!client) throw new Error('Supabase signup unavailable');

      const { data, error: signupError } = await client.auth.signUp({
        email: emailAddress,
        password,
        options: {
          data: {
            full_name: fullName,
            profile_phone: phone,
            ...(worker ? { requested_trade: trade } : {}),
          },
          emailRedirectTo: new URL('/login', window.location.origin).href,
        },
      });
      if (signupError) {
        setError(t(signupError.code === 'weak_password' ? 'signup.weakPassword' : 'signup.cloudError'));
        return;
      }
      if (data.session) {
        router.replace('/user/dashboard');
        return;
      }
      setPassword('');
      setConfirm('');
      setAwaitingConfirmation(true);
    } catch {
      setError(t('signup.cloudError'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen px-4 py-5 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <TopBar />
        <div className="mx-auto max-w-xl py-10">
          <GlassCard>
            <div className="mb-7">
              <Link href="/signup" className="mb-5 inline-flex min-h-10 items-center gap-2 text-sm text-muted hover:text-white">
                {language === 'ur' ? <ArrowRight size={16} /> : <ArrowLeft size={16} />} {t('common.back')}
              </Link>
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan/10 text-cyan"><Icon size={28} /></div>
              <h1 className="text-3xl font-bold">{t(title)}</h1>
              {worker && <p className="mt-3 text-sm text-muted">{t('signup.workerApproval')}</p>}
            </div>
            {awaitingConfirmation ? (
              <div className="space-y-4">
                <p role="status">{t('signup.checkEmail')}</p>
                <Link className="font-bold text-cyan hover:underline" href="/login">{t('signup.login')}</Link>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-5" noValidate>
                <FormField label={t('common.fullName')} name="name" autoComplete="name" value={name} onChange={event => setName(event.target.value)} required />
                {supabaseAuthEnabled && (
                  <FormField label={t('login.email')} name="email" type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required dir="ltr" className="text-left" />
                )}
                <FormField label={t('common.phone')} name="phone" type="tel" inputMode="numeric" placeholder="03001234567" value={phone} onChange={event => setPhone(event.target.value.replace(/\D/g, '').slice(0, 11))} required dir="ltr" className="text-left" autoComplete="tel-national" />
                {worker && (
                  <div className="space-y-2">
                    <label htmlFor="trade" className="block text-sm font-semibold">{t('signup.trade')}</label>
                    <select id="trade" name="trade" className="form-input w-full" value={trade} onChange={event => setTrade(event.target.value)} required>
                      <option value="">{t('signup.selectTrade')}</option>
                      {trades.map(item => <option key={item.id} value={item.id}>{language === 'ur' ? item.labelUr : item.label}</option>)}
                    </select>
                  </div>
                )}
                <FormField label={t('common.password')} name="password" type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} minLength={6} required />
                <p className="-mt-3 text-xs text-muted">{t('signup.passwordHint')}</p>
                <FormField label={t('common.confirmPassword')} name="confirm" type="password" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} required />
                {error && <p role="alert" className="text-sm text-coral">{error}</p>}
                <Button type="submit" disabled={submitting} className="w-full">{t(submitting ? 'signup.creating' : title)} {language === 'ur' ? <ArrowLeft size={18} /> : <ArrowRight size={18} />}</Button>
              </form>
            )}
          </GlassCard>
        </div>
      </div>
    </main>
  );
}
