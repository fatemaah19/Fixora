import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { redirect } from 'next/navigation';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';

export default function AdminDashboardPage() {
  if (supabaseAuthEnabled) redirect('/admin/workers');
  return <AdminDashboard />;
}
