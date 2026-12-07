import { getSupabaseBrowserClient } from './supabaseBrowser';
import type { Complaint } from './types';

type ComplaintRow = {
  id: string;
  customer_id: string;
  message: string;
  status: Complaint['status'];
  response: string | null;
  created_at: string;
};

const columns = 'id, customer_id, message, status, response, created_at';

function table() {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error('Support is unavailable');
  return client.from('support_complaints');
}

function toComplaint(row: ComplaintRow): Complaint {
  return { id: row.id, customerId: row.customer_id, message: row.message, status: row.status,
    response: row.response ?? undefined, createdAt: row.created_at };
}

export async function readCloudComplaints(customerId?: string) {
  const query = table().select(columns).order('created_at', { ascending: false });
  const { data, error } = await (customerId ? query.eq('customer_id', customerId) : query).returns<ComplaintRow[]>();
  if (error) throw error;
  return data.map(toComplaint);
}

export async function createCloudComplaint(message: string) {
  const { data, error } = await table().insert({ message }).select(columns).single<ComplaintRow>();
  if (error) throw error;
  return toComplaint(data);
}

export async function updateCloudComplaint(id: string, changes: Pick<Complaint, 'status' | 'response'>) {
  const { data, error } = await table().update(changes).eq('id', id).select(columns).single<ComplaintRow>();
  if (error) throw error;
  return toComplaint(data);
}
