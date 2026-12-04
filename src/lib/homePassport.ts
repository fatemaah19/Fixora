import { getSupabaseBrowserClient, supabaseAuthEnabled } from './supabaseBrowser';

export type PassportRecord = {
  id: string;
  applicant_name: string;
  checked_by: string;
  work_date: string;
  service_provider: string;
  work_description: string;
};

const demoKey = 'fixora-local-passport-records';

function readDemoRecords(): PassportRecord[] {
  const raw = localStorage.getItem(demoKey);
  if (!raw) return [];
  const records: unknown = JSON.parse(raw);
  if (!Array.isArray(records)) throw new Error('Invalid Home Passport records');
  return records as PassportRecord[];
}

export async function readPassportRecords(customerId: string): Promise<PassportRecord[]> {
  if (!supabaseAuthEnabled) {
    return readDemoRecords().sort((first, second) => second.work_date.localeCompare(first.work_date));
  }
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error('Home Passport is unavailable');

  const { data, error } = await client.from('home_passport_records')
    .select('id,applicant_name,checked_by,work_date,service_provider,work_description')
    .eq('customer_id', customerId)
    .order('work_date', { ascending: false })
    .order('created_at', { ascending: false })
    .returns<PassportRecord[]>();
  if (error) throw error;
  return data;
}

export async function savePassportRecord(record: PassportRecord) {
  if (!supabaseAuthEnabled) {
    const records = readDemoRecords();
    const existing = records.find(item => item.id === record.id);
    if (existing) return existing;
    localStorage.setItem(demoKey, JSON.stringify([record, ...records]));
    return record;
  }
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error('Home Passport is unavailable');

  const { error } = await client.from('home_passport_records').insert(record);
  if (!error) return record;
  const { data } = await client.from('home_passport_records').select('id,applicant_name,checked_by,work_date,service_provider,work_description').eq('id', record.id).maybeSingle<PassportRecord>();
  if (!data) throw error;
  return data;
}
