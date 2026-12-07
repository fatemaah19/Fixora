import { AdminWorkers } from '@/components/admin/AdminWorkers';
import { CloudAdminWorkers } from '@/components/admin/CloudAdminWorkers';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';

export default function AdminWorkersPage() {
  return supabaseAuthEnabled ? <CloudAdminWorkers /> : <AdminWorkers />;
}
