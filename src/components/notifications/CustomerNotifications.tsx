'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthProvider';
import { readCloudBookings } from '@/lib/cloudBookings';
import { readCloudComplaints } from '@/lib/cloudComplaints';
import { getSupabaseBrowserClient } from '@/lib/supabaseBrowser';
import type { LocalNotification } from '@/lib/notificationData';

type Update = Omit<LocalNotification, 'isRead' | 'minutesAgo'>;
type Feed = { items: LocalNotification[]; ready: boolean; error: boolean; markRead: (ids: string[]) => void };
const CustomerNotifications = createContext<Feed | null>(null);

const bookingTitles: Record<string, [string, string]> = {
  requested: ['Booking requested', 'بکنگ کی درخواست بھیج دی گئی'],
  accepted: ['Booking accepted', 'بکنگ قبول ہو گئی'],
  on_the_way: ['Your worker is on the way', 'کاریگر راستے میں ہے'],
  in_progress: ['Work is in progress', 'کام جاری ہے'],
  completed: ['Job completed', 'کام مکمل ہو گیا'],
  cancelled: ['Booking cancelled', 'بکنگ منسوخ ہو گئی'],
};

function replyVersion(response: string) {
  let hash = 0;
  for (let i = 0; i < response.length; i++) {
    hash = Math.imul(31, hash) + response.charCodeAt(i) | 0;
  }
  return hash.toString(36);
}

async function loadUpdates(customerId: string): Promise<Update[]> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error('Notifications unavailable');
  const [{ bookings, progress }, complaints, payments] = await Promise.all([
    readCloudBookings(customerId),
    readCloudComplaints(customerId),
    client.from('booking_payments').select('booking_id, bookings!inner(customer_id)')
      .eq('bookings.customer_id', customerId).eq('customer_done', true).eq('worker_done', true)
      .returns<{ booking_id: string }[]>(),
  ]);
  if (payments.error) throw payments.error;
  const paid = new Set(payments.data.map(payment => payment.booking_id));
  const updates: { item: Update; date: string }[] = [];
  for (const booking of bookings) {
    const status = progress.get(booking.id) ?? booking.status;
    const title = bookingTitles[status];
    const message = { messageEn: booking.description, messageUr: booking.description, href: '/dashboard/bookings' };
    if (paid.has(booking.id)) updates.push({ date: booking.createdAt, item: {
      id: 'payment-' + booking.id, kind: 'earnings', titleEn: 'Payment confirmed', titleUr: 'ادائیگی کی تصدیق ہو گئی', ...message,
    } });
    if (title) updates.push({ date: booking.createdAt, item: {
      id: 'booking-' + booking.id + '-' + status, kind: 'booking', titleEn: title[0], titleUr: title[1], ...message,
    } });
  }
  for (const complaint of complaints) {
    if (!complaint.response && complaint.status !== 'resolved') continue;
    updates.push({ date: complaint.createdAt ?? '', item: {
      id: 'support-' + complaint.id + '-' + complaint.status + '-' + replyVersion(complaint.response ?? ''),
      kind: 'support',
      titleEn: complaint.status === 'resolved' ? 'Support request resolved' : 'Reply to your support request',
      titleUr: complaint.status === 'resolved' ? 'سپورٹ درخواست حل ہو گئی' : 'سپورٹ درخواست کا جواب',
      messageEn: complaint.response || complaint.message,
      messageUr: complaint.response || complaint.message,
      href: '/dashboard/support',
    } });
  }
  return updates.sort((a, b) => b.date.slice(0, 10).localeCompare(a.date.slice(0, 10))).map(({ item }) => item);
}

export const useCustomerNotifications = () => useContext(CustomerNotifications);

export function CustomerNotificationsProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const customerId = session?.userId;
  return <CustomerFeed key={customerId} customerId={customerId}>{children}</CustomerFeed>;
}

function CustomerFeed({ customerId, children }: { customerId?: string; children: ReactNode }) {
  const storageKey = 'fixora-customer-notifications-' + customerId;
  const [read, setRead] = useState<Set<string>>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      return new Set(Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : []);
    } catch { return new Set(); }
  });
  const [updates, setUpdates] = useState<Update[]>();
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!customerId) return;
    let active = true;
    let loading = false;
    const refresh = async () => {
      if (loading) return;
      loading = true;
      try {
        const data = await loadUpdates(customerId);
        if (active) {
          setUpdates(data);
          setError(false);
        }
      } catch {
        if (active) setError(true);
      } finally {
        loading = false;
      }
    };
    void refresh();
    window.addEventListener('focus', refresh);
    const interval = window.setInterval(refresh, 15000);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [customerId]);

  function markRead(ids: string[]) {
    const next = new Set([...read, ...ids]);
    setRead(next);
    try { localStorage.setItem(storageKey, JSON.stringify([...next])); } catch { /* Keep read state for this visit. */ }
  }

  return <CustomerNotifications.Provider value={{
    items: (updates ?? []).map(item => ({ ...item, isRead: read.has(item.id) })),
    ready: updates !== undefined || error,
    error,
    markRead,
  }}>{children}</CustomerNotifications.Provider>;
}
