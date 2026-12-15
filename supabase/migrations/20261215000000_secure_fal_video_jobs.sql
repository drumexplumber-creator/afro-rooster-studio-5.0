-- Track ownership of FAL jobs and enforce per-user request limits atomically.
create table if not exists public.fal_video_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  fal_request_id text unique,
  created_at timestamptz not null default now()
);

create index if not exists fal_video_jobs_user_created_idx
  on public.fal_video_jobs (user_id, created_at desc);

alter table public.fal_video_jobs enable row level security;
revoke all on table public.fal_video_jobs from anon, authenticated;
grant all on table public.fal_video_jobs to service_role;

create or replace function public.reserve_fal_video_job(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_recent integer;
  v_id uuid;
begin
  if p_user_id is null then
    raise exception 'user id is required';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  select count(*)::integer
    into v_count
    from public.fal_video_jobs
   where user_id = p_user_id
     and created_at >= now() - interval '24 hours';

  select count(*)::integer
    into v_recent
    from public.fal_video_jobs
   where user_id = p_user_id
     and created_at >= now() - interval '60 seconds';

  if v_count >= 5 or v_recent >= 1 then
    return null;
  end if;

  insert into public.fal_video_jobs (user_id)
  values (p_user_id)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.reserve_fal_video_job(uuid) from public, anon, authenticated;
grant execute on function public.reserve_fal_video_job(uuid) to service_role;
