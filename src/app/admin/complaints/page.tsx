import { AdminComplaints } from '@/components/admin/AdminComplaints';
import { redirect } from 'next/navigation';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';

export default function AdminComplaintsPage() {
  if (supabaseAuthEnabled) redirect('/admin/workers');
  return <AdminComplaints />;
}
