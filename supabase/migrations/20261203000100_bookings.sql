begin;

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null default auth.uid() references auth.users(id),
  worker_id uuid references auth.users(id),
  trade text not null check (trade in ('electrician', 'ac', 'plumber', 'carpenter')),
  description text not null check (length(btrim(description)) > 0),
  area text not null check (length(btrim(area)) > 0),
  status text not null default 'draft' check (status in (
    'draft', 'requested', 'booked', 'on_the_way', 'in_progress', 'completed', 'cancelled'
  )),
  created_at timestamptz not null default now()
);

create index bookings_customer_id_idx on public.bookings (customer_id);
create index bookings_worker_id_idx on public.bookings (worker_id);
create index bookings_open_trade_idx on public.bookings (trade) where status = 'requested';

alter table public.bookings enable row level security;
revoke all on public.bookings from public, anon, authenticated;
grant select on public.bookings to authenticated;
grant insert (id, trade, description, area) on public.bookings to authenticated;

create policy "Booking participants and eligible workers can read"
on public.bookings for select to authenticated
using (
  customer_id = (select auth.uid())
  or worker_id = (select auth.uid())
  or (
    status = 'requested'
    and worker_id is null
    and (select auth.jwt() -> 'app_metadata' ->> 'fixora_trade') = trade
  )
);

create policy "Customers can start their own draft"
on public.bookings for insert to authenticated
with check (customer_id = (select auth.uid()) and status = 'draft' and worker_id is null);

-- A single conditional update prevents two workers claiming the same booking.
create function public.advance_booking(booking_id uuid, expected_status text)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  actor_trade text := auth.jwt() -> 'app_metadata' ->> 'fixora_trade';
  updated public.bookings;
begin
  if actor is null then
    raise exception 'Authentication required';
  end if;

  update public.bookings as booking
  set status = case expected_status
        when 'draft' then 'requested'
        when 'requested' then 'booked'
        when 'booked' then 'on_the_way'
        when 'on_the_way' then 'in_progress'
        when 'in_progress' then 'completed'
      end,
      worker_id = case when expected_status = 'requested' then actor else booking.worker_id end
  where booking.id = booking_id
    and booking.status = expected_status
    and (
      (expected_status = 'draft' and booking.customer_id = actor)
      or (
        expected_status = 'requested'
        and booking.worker_id is null
        and booking.customer_id <> actor
        and booking.trade = actor_trade
      )
      or (
        expected_status in ('booked', 'on_the_way', 'in_progress')
        and booking.worker_id = actor
      )
    )
  returning booking.* into updated;

  if not found then
    raise exception 'Booking state changed or access denied';
  end if;
  return updated;
end;
$$;

revoke all on function public.advance_booking(uuid, text) from public, anon, authenticated;
grant execute on function public.advance_booking(uuid, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('booking-photos', 'booking-photos', false, 10485760, array['image/jpeg']);

-- Each booking can have up to three photos. Upload paths use <booking UUID>/1.jpg, etc.
create policy "Customers can upload photos to their draft"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'booking-photos'
  and exists (
    select 1 from public.bookings as booking
    where booking.customer_id = (select auth.uid())
      and booking.status = 'draft'
      and storage.objects.name in (booking.id || '/1.jpg', booking.id || '/2.jpg', booking.id || '/3.jpg')
  )
);

create policy "Booking participants can read photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'booking-photos'
  and exists (
    select 1 from public.bookings as booking
    where (booking.customer_id = (select auth.uid()) or booking.worker_id = (select auth.uid()))
      and storage.objects.name in (booking.id || '/1.jpg', booking.id || '/2.jpg', booking.id || '/3.jpg')
  )
);

create policy "Customers can remove photos from their draft"
on storage.objects for delete to authenticated
using (
  bucket_id = 'booking-photos'
  and exists (
    select 1 from public.bookings as booking
    where booking.customer_id = (select auth.uid())
      and booking.status = 'draft'
      and storage.objects.name in (booking.id || '/1.jpg', booking.id || '/2.jpg', booking.id || '/3.jpg')
  )
);

commit;
