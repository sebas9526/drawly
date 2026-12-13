-- =============================================================================
-- Current user (/auth/me) and health check.
-- =============================================================================

-- AuthUser wire shape: id, full_name, email, avatar_url, email_verified_at, created_at.
create or replace function public.get_me()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_result jsonb;
begin
  select jsonb_build_object(
    'id', u.id,
    'full_name', coalesce(p.full_name, split_part(u.email, '@', 1)),
    'email', u.email,
    'avatar_url', p.avatar_url,
    'email_verified_at', u.email_confirmed_at,
    'created_at', u.created_at
  )
  into v_result
  from auth.users u
  left join public.profiles p on p.id = u.id
  where u.id = v_uid and (p.deleted_at is null);
  if v_result is null then
    perform private.fail(401, 'Authentication required.');
  end if;
  return v_result;
end;
$$;

create or replace function public.health()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('status', 'ok');
$$;

grant execute on function public.get_me() to authenticated;
grant execute on function public.health() to anon, authenticated;
