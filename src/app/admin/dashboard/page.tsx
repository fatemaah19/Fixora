import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { CloudAdminOverview } from '@/components/admin/CloudAdminOverview';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';

export default function AdminDashboardPage() {
  if (supabaseAuthEnabled) return <CloudAdminOverview />;
  return <AdminDashboard />;
}
