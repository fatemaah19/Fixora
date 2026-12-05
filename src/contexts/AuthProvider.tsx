'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Role, TradeId } from '@/lib/types';
import type { User } from '@supabase/supabase-js';
import { createSupabaseLoginClient, getSupabaseBrowserClient, supabaseAuthEnabled } from '@/lib/supabaseBrowser';

type Session = { role: Role; phone: string; userId?: string; displayName?: string; pendingWorker?: boolean; trade?: TradeId } | null;
type AuthContextValue = { session: Session; ready: boolean; login: (phone: string, password: string, email?: string) => Promise<Role | null>; logout: () => void; register: (role: 'user' | 'worker', phone: string) => void };
const AuthContext = createContext<AuthContextValue | null>(null);
const demoAccounts: Record<string, { password: string; role: Role }> = {
  '03001234567': { password: 'demo123', role: 'user' },
  '03007654321': { password: 'demo123', role: 'worker' },
  '03000000000': { password: 'admin123', role: 'admin' },
};
function profilePhone(user: User) {
  const phone: unknown = user.user_metadata.profile_phone;
  if (typeof phone === 'string' && /^03\d{9}$/.test(phone)) return phone;
  return (user.phone ?? '').replace(/^\+?92(?=3\d{9}$)/, '0');
}

function cloudSession(user: User): NonNullable<Session> {
  const trade: unknown = user.app_metadata.fixora_trade;
  const approvedTrade = trade === 'electrician' || trade === 'ac' || trade === 'plumber' || trade === 'carpenter'
    ? trade : undefined;
  const role = user.app_metadata.fixora_role === 'admin' ? 'admin' : approvedTrade ? 'worker' : 'user';
  const fullName: unknown = user.user_metadata.full_name;
  const displayName = typeof fullName === 'string' ? fullName.trim() : undefined;
  const requestedTrade: unknown = user.user_metadata.requested_trade;
  const pendingWorker = role === 'user' && (requestedTrade === 'electrician' || requestedTrade === 'ac' || requestedTrade === 'plumber' || requestedTrade === 'carpenter');
  return { role, phone: profilePhone(user), userId: user.id, displayName, pendingWorker, trade: approvedTrade };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
  const client = getSupabaseBrowserClient();
  if (client) {
    const { data } = client.auth.onAuthStateChange((_event, current) => {
      setSession(current ? cloudSession(current.user) : null);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }

  let cancelled = false;

  const restoreSession = async () => {
    let savedSession: Session = null;

    try {
      const raw = localStorage.getItem('fixora-session');

      if (raw) {
        savedSession = JSON.parse(raw) as Session;
      }
    } catch {
      localStorage.removeItem('fixora-session');
    }

    if (!cancelled) {
      setSession(savedSession);
      setReady(true);
    }
  };

  void restoreSession();

  return () => {
    cancelled = true;
  };
}, []);
  const login = useCallback(async (phone: string, password: string, email?: string): Promise<Role | null> => {
    const client = getSupabaseBrowserClient();
    if (client) {
      const attempt = createSupabaseLoginClient();
      if (!email || !attempt) return null;
      const { data, error } = await attempt.auth.signInWithPassword({ email, password });
      if (error || !data.user || !data.session) return null;
      const savedPhone = profilePhone(data.user);
      if (savedPhone && savedPhone !== phone) {
        await attempt.auth.signOut({ scope: 'local' });
        return null;
      }
      const { data: accepted, error: sessionError } = await client.auth.setSession(data.session);
      if (sessionError || !accepted.user) return null;
      const next = cloudSession(accepted.user);
      setSession(next);
      return next.role;
    }
    const account = demoAccounts[phone];
    if (!account || account.password !== password) return null;
    const next = { role: account.role, phone }; setSession(next); localStorage.setItem('fixora-session', JSON.stringify(next)); return next.role;
  }, []);
  const logout = useCallback(() => {
    const client = getSupabaseBrowserClient();
    if (client) {
      void client.auth.signOut({ scope: 'local' });
      return;
    }
    setSession(null);
    localStorage.removeItem('fixora-session');
  }, []);
  const register = useCallback((role: 'user' | 'worker', phone: string) => { if (supabaseAuthEnabled) return; const next = { role, phone }; setSession(next); localStorage.setItem('fixora-session', JSON.stringify(next)); }, []);
  const value = useMemo(() => ({ session, ready, login, logout, register }), [session, ready, login, logout, register]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() { const context = useContext(AuthContext); if (!context) throw new Error('useAuth must be used within AuthProvider'); return context; }
