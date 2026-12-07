begin;

create function public.get_fixora_admin_view(customer_page integer default null)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from auth.users a where a.id = auth.uid()
      and a.email_confirmed_at is not null and a.raw_app_meta_data->>'fixora_role' = 'admin'
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if customer_page is not null then
    if customer_page < 0 or customer_page > 100000 then
      raise exception 'Invalid page' using errcode = '22023';
    end if;

    return (
      select coalesce(jsonb_agg(to_jsonb(customer) order by customer.created_at desc, customer.id), '[]'::jsonb)
      from (
        select u.id, coalesce(nullif(u.raw_user_meta_data->>'full_name', ''), '') as full_name,
          u.created_at, u.email_confirmed_at is not null as verified
        from auth.users u
        where u.raw_app_meta_data->>'fixora_role' is distinct from 'admin'
          and not coalesce((u.raw_app_meta_data->>'fixora_trade') in ('plumber','ac','carpenter','electrician'), false)
          and not coalesce((u.raw_user_meta_data->>'requested_trade') in ('plumber','ac','carpenter','electrician'), false)
        order by u.created_at desc, u.id
        limit 26 offset customer_page * 25
      ) customer
    );
  end if;

  return jsonb_build_object(
    'customers', (select count(*) from auth.users u
      where u.raw_app_meta_data->>'fixora_role' is distinct from 'admin'
        and not coalesce((u.raw_app_meta_data->>'fixora_trade') in ('plumber','ac','carpenter','electrician'), false)
        and not coalesce((u.raw_user_meta_data->>'requested_trade') in ('plumber','ac','carpenter','electrician'), false)),
    'workers', (select count(*) from auth.users u
      where u.raw_app_meta_data->>'fixora_role' is distinct from 'admin'
        and u.raw_app_meta_data->>'fixora_trade' in ('plumber','ac','carpenter','electrician')),
    'applications', (select count(*) from public.list_pending_worker_applications()),
    'bookings', (select count(*) from public.bookings where status <> 'draft'),
    'completed', (select count(*) from public.bookings where status = 'completed'),
    'paid', (select count(*) from public.bookings b join public.booking_payments p on p.booking_id = b.id
      where b.status = 'completed' and p.customer_done and p.worker_done)
  );
end;
$$;

revoke execute on function public.get_fixora_admin_view(integer) from public, anon;
grant execute on function public.get_fixora_admin_view(integer) to authenticated;

commit;
