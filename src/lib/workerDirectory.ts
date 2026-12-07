import { getSupabaseBrowserClient } from './supabaseBrowser';
import type { TradeId } from './types';

export type DirectoryDetails = { experience_years: number | null; whatsapp: string | null };
type Professional = DirectoryDetails & { id: string; name: string; trade: TradeId; rating: number; reviews: number };

function client() {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Worker directory unavailable');
  return supabase;
}

export async function readWorkerDirectoryDetails(id: string) {
  const { data, error } = await client().from('worker_directory_profiles')
    .select('experience_years, whatsapp').eq('worker_id', id).maybeSingle<DirectoryDetails>();
  if (error) throw error;
  return data;
}

export async function saveWorkerDirectoryDetails(id: string, details: DirectoryDetails) {
  const { error } = await client().from('worker_directory_profiles')
    .upsert({ worker_id: id, ...details });
  if (error) throw error;
}

export async function readProfessionals() {
  const { data, error } = await client().rpc('list_fixora_professionals');
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Invalid worker directory response');
  return data as Professional[];
}
