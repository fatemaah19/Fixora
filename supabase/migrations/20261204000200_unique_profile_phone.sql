begin;

create table public.customer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text not null unique check (phone ~ '^03[0-9]{9}$')
);

alter table public.customer_profiles enable row level security;
revoke all on public.customer_profiles from public, anon, authenticated;
grant select on public.customer_profiles to authenticated;
create policy "Users can read their own profile" on public.customer_profiles
  for select to authenticated using (user_id = (select auth.uid()));

create function public.sync_fixora_customer_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_user_meta_data ? 'profile_phone' then
    insert into public.customer_profiles (user_id, full_name, phone)
    values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.raw_user_meta_data ->> 'profile_phone')
    on conflict (user_id) do update set full_name = excluded.full_name, phone = excluded.phone;
  elsif tg_op = 'UPDATE' then
    if old.raw_user_meta_data ? 'profile_phone' then
      raise exception 'A Fixora profile phone is required';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.sync_fixora_customer_profile() from public, anon, authenticated;
create trigger sync_fixora_customer_profile
  after insert or update of raw_user_meta_data on auth.users
  for each row execute function public.sync_fixora_customer_profile();

insert into public.customer_profiles (user_id, full_name, phone)
select id, coalesce(raw_user_meta_data ->> 'full_name', ''), raw_user_meta_data ->> 'profile_phone'
from auth.users where raw_user_meta_data ? 'profile_phone';

commit;
