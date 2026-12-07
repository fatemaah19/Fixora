begin;

create table public.worker_directory_profiles (
  worker_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  experience_years integer check (experience_years between 0 and 50),
  whatsapp text check (whatsapp ~ '^03[0-9]{9}$')
);
alter table public.worker_directory_profiles enable row level security;
revoke all on public.worker_directory_profiles from public, anon, authenticated;
grant select, insert (worker_id, experience_years, whatsapp), update (worker_id, experience_years, whatsapp)
  on public.worker_directory_profiles to authenticated;
create policy "Approved workers manage their own listing" on public.worker_directory_profiles
for all to authenticated
using (worker_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'fixora_trade') in ('electrician','plumber','ac','carpenter'))
with check (worker_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'fixora_trade') in ('electrician','plumber','ac','carpenter'));

create function public.list_fixora_professionals()
returns table (id uuid, name text, trade text, experience_years integer, whatsapp text, rating numeric, reviews bigint)
language sql stable security definer set search_path = ''
as $$
  select u.id, coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), 'Professional'),
         u.raw_app_meta_data->>'fixora_trade', p.experience_years, p.whatsapp,
         coalesce(r.rating, 0), r.reviews
  from auth.users u
  left join public.worker_directory_profiles p on p.worker_id = u.id
  cross join lateral (
    select avg(br.rating) as rating, count(*) as reviews
    from public.bookings b join public.booking_reviews br on br.booking_id = b.id
    where b.worker_id = u.id and b.status = 'completed'
  ) r
  where auth.uid() is not null and u.email_confirmed_at is not null
    and u.raw_app_meta_data->>'fixora_role' is distinct from 'admin'
    and u.raw_app_meta_data->>'fixora_trade' in ('electrician','plumber','ac','carpenter');
$$;
revoke execute on function public.list_fixora_professionals() from public, anon;
grant execute on function public.list_fixora_professionals() to authenticated;

commit;
