begin;

create table public.home_passport_records (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  applicant_name text not null check (char_length(btrim(applicant_name)) between 1 and 120),
  checked_by text not null check (char_length(btrim(checked_by)) between 1 and 120),
  expiry_date date not null,
  work_date date not null,
  service_provider text not null check (char_length(btrim(service_provider)) between 1 and 120),
  work_description text not null check (char_length(btrim(work_description)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index home_passport_records_customer_work_date_idx
  on public.home_passport_records (customer_id, work_date desc, created_at desc);

alter table public.home_passport_records enable row level security;
revoke all on public.home_passport_records from public, anon, authenticated;
grant select on public.home_passport_records to authenticated;
grant insert (id, applicant_name, checked_by, expiry_date, work_date, service_provider, work_description)
  on public.home_passport_records to authenticated;

create policy "Customers can read their own Home Passport records"
  on public.home_passport_records for select to authenticated
  using (customer_id = (select auth.uid()));

create policy "Customers can add their own Home Passport records"
  on public.home_passport_records for insert to authenticated
  with check (customer_id = (select auth.uid()));

commit;
