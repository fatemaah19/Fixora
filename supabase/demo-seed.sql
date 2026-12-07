-- Run manually on a verified, dedicated Fixora demo database after migrations.
-- Demo identities are display-only. No passwords, phone numbers, or messages.
begin;

select pg_advisory_xact_lock(hashtext('fixora-demo-v1'));

do $$
begin
  if exists (
    select 1 from auth.users
    where raw_app_meta_data->>'fixora_seed' is distinct from 'demo-v1'
  ) or exists (
    select 1 from public.bookings where description not like '[DEMO] %'
  ) then
    raise exception 'Fixora demo seed requires a dedicated database with only tagged demo data';
  end if;
end;
$$;

create temp table demo_people on commit drop as
select
  md5('fixora-demo-v1-person-' || n)::uuid as id,
  n,
  case when n <= 120 then 'customer' when n <= 186 then 'worker' else 'admin' end as kind,
  (array['plumber','electrician','ac','carpenter'])[1 + (n - 121 + 120) % 4] as trade,
  format('[DEMO] %s %s · %s',
    (array['Areeba','Hamza','Sana','Danish','Hira','Bilal','Noor','Zain','Iqra','Usman','Mariam','Saad'])[1 + (n - 1) % 12],
    (array['Mir','Aziz','Qureshi','Shah','Nadeem','Raza','Khan','Malik','Iqbal','Javed','Hassan','Ali','Sheikh'])[1 + (n - 1) % 13],
    lpad(n::text, 3, '0')) as full_name
from generate_series(1, 189) as n;

insert into auth.users (
  instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data,
  raw_user_meta_data, created_at, updated_at
)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated',
  format('fixora-demo-%s@example.invalid', n), now(),
  jsonb_build_object('fixora_seed','demo-v1','provider','email','providers',jsonb_build_array('email'))
    || case when kind = 'admin' then jsonb_build_object('fixora_role','admin')
            when kind = 'worker' and n <= 180 then jsonb_build_object('fixora_trade',trade)
            else '{}'::jsonb end,
  jsonb_build_object('full_name',full_name)
    || case when kind = 'worker' then jsonb_build_object('requested_trade',trade)
            else '{}'::jsonb end,
  now() - interval '100 days', now()
from demo_people
on conflict (id) do nothing;

create temp table demo_jobs on commit drop as
select
  md5('fixora-demo-v1-booking-' || n)::uuid as id,
  n,
  1 + (n * 37 - 1) % 120 as customer_number,
  121 + (n - 1) % 4 + 4 * ((n / 4 * 7 + n / 60) % 15) as worker_number,
  (array['plumber','electrician','ac','carpenter'])[1 + (n - 1) % 4] as trade,
  (array['Gulgasht','Bosan Road','Shah Rukn-e-Alam','New Multan','Wapda Town','Cantt','Mumtazabad'])[1 + (n * 13) % 7] as area,
  case when n * 37 % 100 < 65 then 'completed'
       when n * 37 % 100 < 75 then 'requested'
       when n * 37 % 100 < 81 then 'booked'
       when n * 37 % 100 < 85 then 'on_the_way'
       when n * 37 % 100 < 90 then 'in_progress'
       when n * 37 % 100 < 98 then 'cancelled'
       else 'draft' end as status
from generate_series(1, 480) as n;

insert into public.bookings (id, customer_id, worker_id, trade, description, area, status, created_at)
select job.id, customer.id,
  case when job.status in ('completed','booked','on_the_way','in_progress') then worker.id end,
  job.trade, '[DEMO] ' ||
    (case job.trade
      when 'plumber' then array['Replace a dripping kitchen mixer','Clear a slow bathroom drain','Repair a leaking cistern','Check low water pressure']
      when 'electrician' then array['Diagnose a tripping breaker','Replace a loose wall socket','Fit a ceiling fan regulator','Trace an intermittent light circuit']
      when 'ac' then array['Service a split AC before summer','Investigate weak cooling','Clear a leaking indoor drain','Diagnose a noisy outdoor unit']
      else array['Realign cabinet doors','Repair a sticking bedroom door','Replace drawer runners','Fit shelves in a utility cupboard']
    end)[1 + (job.n / 4) % 4],
  job.area, job.status,
  now() - make_interval(days => case
    when job.status in ('completed','cancelled') then 2 + (job.n * 17) % 84
    else job.n % 8 end, hours => job.n % 19)
from demo_jobs job
join demo_people customer on customer.n = job.customer_number
join demo_people worker on worker.n = job.worker_number
on conflict (id) do nothing;

insert into public.booking_reviews (booking_id, rating, comment, created_at)
select booking.id, score.rating, '[DEMO] ' ||
  (array['The issue came back after the visit.','The repair worked but needed a follow-up.',
    'The work was satisfactory, although the visit took longer than expected.',
    'The technician explained the repair and left the area tidy.',
    'Arrived on time, fixed the issue, and tested everything before leaving.'])[score.rating],
  booking.created_at + interval '1 day'
from demo_jobs job
join public.bookings booking on booking.id = job.id
cross join lateral (
  select case when job.n * 13 % 100 < 55 then 5 when job.n * 13 % 100 < 83 then 4
    when job.n * 13 % 100 < 95 then 3 when job.n * 13 % 100 < 99 then 2 else 1 end
) as score(rating)
where booking.status = 'completed' and job.n % 5 <> 0
on conflict (booking_id) do nothing;

select (select count(*) from auth.users u join demo_people p using (id)) as demo_accounts,
  count(*) as demo_bookings,
  count(*) filter (where b.status = 'completed') as completed,
  count(r.booking_id) as reviews, round(avg(r.rating), 2) as avg_rating
from demo_jobs j
join public.bookings b using (id)
left join public.booking_reviews r on r.booking_id = b.id;

select b.trade, count(*) as bookings,
  count(*) filter (where b.status = 'completed') as completed,
  round(100.0 * count(*) filter (where b.status = 'completed') / count(*), 1) as completion_pct,
  count(r.booking_id) as reviews, round(avg(r.rating), 2) as avg_rating
from demo_jobs j
join public.bookings b using (id)
left join public.booking_reviews r on r.booking_id = b.id
group by b.trade order by b.trade;

select b.status, count(*) as bookings
from demo_jobs j join public.bookings b using (id)
group by b.status order by b.status;

commit;
