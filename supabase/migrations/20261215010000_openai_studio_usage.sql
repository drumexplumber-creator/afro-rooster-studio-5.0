-- Server-only per-user usage guardrails for OpenAI-backed Studio requests.
create table if not exists public.openai_studio_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('script', 'image')),
  created_at timestamptz not null default now()
);
create index if not exists openai_studio_requests_user_action_created_idx
  on public.openai_studio_requests (user_id, action, created_at desc);
alter table public.openai_studio_requests enable row level security;
revoke all on table public.openai_studio_requests from anon, authenticated;
grant all on table public.openai_studio_requests to service_role;

create or replace function public.reserve_openai_studio_request(p_user_id uuid, p_action text)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare v_daily_count integer; v_recent_count integer; v_limit integer; v_id uuid;
begin
  if p_user_id is null or p_action not in ('script', 'image') then
    raise exception 'valid user and action are required';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text || ':' || p_action, 0));
  v_limit := case when p_action = 'image' then 5 else 20 end;
  select count(*)::integer into v_daily_count from public.openai_studio_requests
   where user_id = p_user_id and action = p_action and created_at >= now() - interval '24 hours';
  select count(*)::integer into v_recent_count from public.openai_studio_requests
   where user_id = p_user_id and action = p_action and created_at >= now() - interval '30 seconds';
  if v_daily_count >= v_limit or v_recent_count >= 1 then return null; end if;
  insert into public.openai_studio_requests (user_id, action) values (p_user_id, p_action) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.reserve_openai_studio_request(uuid, text) from public, anon, authenticated;
grant execute on function public.reserve_openai_studio_request(uuid, text) to service_role;
