create function public.list_pending_worker_applications()
returns table (worker_id uuid, full_name text, email text, requested_trade text)
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from auth.users a
    where a.id = auth.uid() and a.email_confirmed_at is not null
      and a.raw_app_meta_data->>'fixora_role' = 'admin'
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return query
    select u.id, u.raw_user_meta_data->>'full_name', u.email::text, u.raw_user_meta_data->>'requested_trade'
    from auth.users u
    where u.email_confirmed_at is not null
      and u.raw_user_meta_data->>'requested_trade' in ('electrician', 'ac', 'plumber', 'carpenter')
      and u.raw_app_meta_data->>'fixora_trade' is null
      and u.raw_app_meta_data->>'fixora_role' is distinct from 'admin'
    order by u.created_at, u.id;
end;
$$;

create function public.approve_worker_application(target_id uuid, target_trade text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from auth.users a
    where a.id = auth.uid() and a.email_confirmed_at is not null
      and a.raw_app_meta_data->>'fixora_role' = 'admin'
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  update auth.users u
  set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('fixora_trade', target_trade)
  where u.id = target_id
    and u.email_confirmed_at is not null
    and target_trade in ('electrician', 'ac', 'plumber', 'carpenter')
    and u.raw_user_meta_data->>'requested_trade' = target_trade
    and u.raw_app_meta_data->>'fixora_trade' is null
    and u.raw_app_meta_data->>'fixora_role' is distinct from 'admin';

  if not found then
    raise exception 'Worker application is no longer pending' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.list_pending_worker_applications() from public, anon, authenticated;
revoke execute on function public.approve_worker_application(uuid, text) from public, anon, authenticated;
grant execute on function public.list_pending_worker_applications() to authenticated;
grant execute on function public.approve_worker_application(uuid, text) to authenticated;
