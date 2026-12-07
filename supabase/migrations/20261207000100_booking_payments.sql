begin;

create table public.booking_payments (
  booking_id uuid primary key references public.bookings(id),
  customer_done boolean not null default false,
  worker_done boolean not null default false
);

alter table public.booking_payments enable row level security;
revoke all on public.booking_payments from public, anon, authenticated;
grant select on public.booking_payments to authenticated;

create policy "Booking participants can read payments"
on public.booking_payments for select to authenticated
using (exists (
  select 1 from public.bookings b
  where b.id = booking_id and (select auth.uid()) in (b.customer_id, b.worker_id)
));

create function public.set_booking_payment_status(target_id uuid, is_done boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor_is_customer boolean;
begin
  select b.customer_id = auth.uid() into actor_is_customer
  from public.bookings b
  where b.id = target_id and b.status = 'completed' and b.worker_id is not null
    and auth.uid() in (b.customer_id, b.worker_id);

  if not found then
    raise exception 'A completed booking shared with this account is required' using errcode = '42501';
  end if;

  insert into public.booking_payments as p (booking_id, customer_done, worker_done)
  values (target_id, actor_is_customer and is_done, not actor_is_customer and is_done)
  on conflict (booking_id) do update set
    customer_done = case when actor_is_customer then excluded.customer_done else p.customer_done end,
    worker_done = case when actor_is_customer then p.worker_done else excluded.worker_done end;
end;
$$;

create function public.get_my_payment_totals()
returns table (received bigint, pending bigint)
language sql stable set search_path = ''
as $$
  select count(*) filter (where p.customer_done and p.worker_done),
         count(*) filter (where not coalesce(p.customer_done and p.worker_done, false))
  from public.bookings b left join public.booking_payments p on p.booking_id = b.id
  where b.worker_id = auth.uid() and b.status = 'completed';
$$;

revoke execute on function public.set_booking_payment_status(uuid, boolean) from public, anon;
grant execute on function public.set_booking_payment_status(uuid, boolean) to authenticated;
revoke execute on function public.get_my_payment_totals() from public, anon;
grant execute on function public.get_my_payment_totals() to authenticated;

commit;
