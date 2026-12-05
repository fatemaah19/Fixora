create function public.get_my_worker_rating()
returns table (average_rating numeric, review_count bigint)
language sql stable security definer set search_path = ''
as $$
  select round(avg(review.rating), 1), count(*)
  from public.booking_reviews review
  join public.bookings booking on booking.id = review.booking_id
  where booking.worker_id = (select auth.uid()) and booking.status = 'completed';
$$;

revoke execute on function public.get_my_worker_rating() from public, anon, authenticated;
grant execute on function public.get_my_worker_rating() to authenticated;
