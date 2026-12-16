-- 双拼诊所 (Shuangpin Pulse) · Supabase 云同步与免费体验配额表结构
-- 请在 Supabase Dashboard -> SQL Editor 中执行本文件

-- 1. 用户训练档案表（每用户一行 JSONB，严格 RLS 仅本人可读写）
create table if not exists public.shuangpin_archives (
  user_id uuid primary key references auth.users (id) on delete cascade,
  schema_version int not null default 2,
  archive_data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.shuangpin_archives enable row level security;

drop policy if exists "Users can view own archive" on public.shuangpin_archives;
create policy "Users can view own archive"
  on public.shuangpin_archives
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own archive" on public.shuangpin_archives;
create policy "Users can insert own archive"
  on public.shuangpin_archives
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own archive" on public.shuangpin_archives;
create policy "Users can update own archive"
  on public.shuangpin_archives
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own archive" on public.shuangpin_archives;
create policy "Users can delete own archive"
  on public.shuangpin_archives
  for delete
  using (auth.uid() = user_id);

create or replace function public.touch_shuangpin_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_shuangpin_archives_updated_at on public.shuangpin_archives;
create trigger trg_shuangpin_archives_updated_at
  before update on public.shuangpin_archives
  for each row execute function public.touch_shuangpin_updated_at();

-- 2. AI 免费体验每日配额表（仅 Edge Function service_role 通过 RPC 访问，禁止前端直连）
create table if not exists public.ai_daily_quota (
  subject_key text not null,
  quota_date date not null default current_date,
  used_count int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (subject_key, quota_date)
);

alter table public.ai_daily_quota enable row level security;

-- 原子检查并扣减每日配额 RPC
create or replace function public.consume_ai_quota(
  p_subject_key text,
  p_date date default current_date,
  p_limit int default 3
)
returns table (
  allowed boolean,
  remaining int,
  used_count int
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used int;
begin
  insert into public.ai_daily_quota (subject_key, quota_date, used_count)
  values (p_subject_key, p_date, 0)
  on conflict (subject_key, quota_date) do nothing;

  update public.ai_daily_quota
  set used_count = ai_daily_quota.used_count + 1,
      updated_at = now()
  where subject_key = p_subject_key
    and quota_date = p_date
    and ai_daily_quota.used_count < p_limit
  returning ai_daily_quota.used_count into v_used;

  if found then
    return query select true, greatest(p_limit - v_used, 0), v_used;
  else
    select ai_daily_quota.used_count into v_used
    from public.ai_daily_quota
    where subject_key = p_subject_key and quota_date = p_date;
    return query select false, 0, coalesce(v_used, p_limit);
  end if;
end;
$$;

revoke all on function public.consume_ai_quota(text, date, int) from public;
grant execute on function public.consume_ai_quota(text, date, int) to service_role;
