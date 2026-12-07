begin;

create table public.support_complaints (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null default auth.uid() references auth.users(id),
  message text not null check (char_length(btrim(message)) between 1 and 4000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  response text check (char_length(response) <= 4000),
  created_at timestamptz not null default now()
);
create index support_complaints_customer_id_idx on public.support_complaints (customer_id);
alter table public.support_complaints enable row level security;
revoke all on public.support_complaints from public, anon, authenticated;
grant select, insert (message), update (response, status) on public.support_complaints to authenticated;

create function public.can_manage_support_complaints()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from auth.users u where u.id = auth.uid()
    and u.email_confirmed_at is not null and u.raw_app_meta_data->>'fixora_role' = 'admin');
$$;
revoke execute on function public.can_manage_support_complaints() from public, anon;
grant execute on function public.can_manage_support_complaints() to authenticated;

create policy "Customers and admins can read complaints" on public.support_complaints
for select to authenticated using (customer_id = (select auth.uid()) or (select public.can_manage_support_complaints()));
create policy "Customers can submit complaints" on public.support_complaints
for insert to authenticated with check (customer_id = (select auth.uid()));
create policy "Admins can update complaints" on public.support_complaints
for update to authenticated using ((select public.can_manage_support_complaints()))
with check ((select public.can_manage_support_complaints()));

commit;
