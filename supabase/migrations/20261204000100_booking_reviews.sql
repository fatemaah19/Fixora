begin;

create table public.booking_reviews (
  booking_id uuid primary key references public.bookings(id),
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (length(btrim(comment)) between 1 and 500),
  created_at timestamptz not null default now()
);

alter table public.booking_reviews enable row level security;
revoke all on public.booking_reviews from public, anon, authenticated;
grant select on public.booking_reviews to authenticated;
grant insert (booking_id, rating, comment) on public.booking_reviews to authenticated;
grant update (rating, comment) on public.booking_reviews to authenticated;

create policy "Customers can read their booking reviews"
on public.booking_reviews for select to authenticated
using (exists (
  select 1 from public.bookings as booking
  where booking.id = booking_id and booking.customer_id = (select auth.uid())
));

create policy "Customers can review their own completed bookings"
on public.booking_reviews for insert to authenticated
with check (exists (
  select 1 from public.bookings as booking
  where booking.id = booking_id and booking.customer_id = (select auth.uid())
    and booking.status = 'completed'
));

create policy "Customers can edit their own completed booking reviews"
on public.booking_reviews for update to authenticated
using (exists (
  select 1 from public.bookings as booking
  where booking.id = booking_id and booking.customer_id = (select auth.uid())
    and booking.status = 'completed'
))
with check (exists (
  select 1 from public.bookings as booking
  where booking.id = booking_id and booking.customer_id = (select auth.uid())
    and booking.status = 'completed'
));

create function public.save_booking_review(review_booking_id uuid, review_rating smallint, review_comment text)
returns public.booking_reviews
language sql
security invoker
set search_path = ''
as $$
  insert into public.booking_reviews (booking_id, rating, comment)
  values (review_booking_id, review_rating, btrim(review_comment))
  on conflict (booking_id) do update set rating = excluded.rating, comment = excluded.comment
  returning *;
$$;

revoke all on function public.save_booking_review(uuid, smallint, text) from public, anon, authenticated;
grant execute on function public.save_booking_review(uuid, smallint, text) to authenticated;

commit;
