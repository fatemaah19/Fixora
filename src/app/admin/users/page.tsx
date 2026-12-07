import { redirect } from 'next/navigation';
import { CloudAdminOverview } from '@/components/admin/CloudAdminOverview';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';

export default function AdminUsersPage() {
  if (!supabaseAuthEnabled) redirect('/admin/dashboard');
  return <CloudAdminOverview users />;
}
