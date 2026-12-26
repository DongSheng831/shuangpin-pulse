-- 双拼诊所 (Shuangpin Pulse) · 60 秒压测周榜开放自定义方案（custom + custom_scheme_name）
-- 请在 Supabase Dashboard -> SQL Editor 中增量执行本脚本

-- 1. 为 clinical_sessions 与 guest_clinical_sessions 增加 custom_scheme_name（上限 10 字）
alter table public.clinical_sessions
  add column if not exists custom_scheme_name text;

alter table public.guest_clinical_sessions
  add column if not exists custom_scheme_name text;

-- 2. 安全放宽 scheme 枚举白名单，允许 'custom'
do $$
declare
  v_con record;
begin
  for v_con in
    select conname, conrelid::regclass as tbl
    from pg_constraint
    where contype = 'c'
      and conrelid in (
        'public.clinical_sessions'::regclass,
        'public.guest_clinical_sessions'::regclass,
        'public.leaderboard_profiles'::regclass
      )
      and pg_get_constraintdef(oid) ilike '%ziranma%'
  loop
    execute format('alter table %s drop constraint if exists %I', v_con.tbl, v_con.conname);
  end loop;
end $$;

alter table public.clinical_sessions
  add constraint clinical_sessions_scheme_check
  check (scheme in ('ziranma', 'xiaohe', 'ms', 'sougou', 'abc', 'custom'));

alter table public.guest_clinical_sessions
  add constraint guest_clinical_sessions_scheme_check
  check (scheme in ('ziranma', 'xiaohe', 'ms', 'sougou', 'abc', 'custom'));

alter table public.leaderboard_profiles
  add constraint leaderboard_profiles_scheme_check
  check (preferred_scheme in ('ziranma', 'xiaohe', 'ms', 'sougou', 'abc', 'custom'));

alter table public.clinical_sessions
  drop constraint if exists clinical_sessions_custom_scheme_name_len;
alter table public.clinical_sessions
  add constraint clinical_sessions_custom_scheme_name_len
  check (custom_scheme_name is null or char_length(custom_scheme_name) <= 10);

alter table public.guest_clinical_sessions
  drop constraint if exists guest_clinical_sessions_custom_scheme_name_len;
alter table public.guest_clinical_sessions
  add constraint guest_clinical_sessions_custom_scheme_name_len
  check (custom_scheme_name is null or char_length(custom_scheme_name) <= 10);

-- 3. 辅助清洗函数：过滤 HTML / 控制字符并截取最多 10 字
create or replace function public.sanitize_custom_scheme_name(p_raw text)
returns text
language sql
immutable
as $$
  select nullif(
    left(
      trim(
        regexp_replace(
          regexp_replace(coalesce(p_raw, ''), '<[^>]*>', '', 'g'),
          '[<>"''&\x00-\x1f\x7f]',
          '',
          'g'
        )
      ),
      10
    ),
    ''
  );
$$;

-- 4. 更新登录用户 start_clinical_session RPC（兼容旧版单参调用）
create or replace function public.start_clinical_session(
  p_scheme text,
  p_scheme_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session_id uuid;
  v_week_key text;
  v_scheme_name text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_scheme not in ('ziranma', 'xiaohe', 'ms', 'sougou', 'abc', 'custom') then
    raise exception 'Invalid scheme: %', p_scheme;
  end if;

  v_week_key := to_char(now() at time zone 'Asia/Shanghai', 'IYYY-"W"IW');
  v_scheme_name := case
    when p_scheme = 'custom' then public.sanitize_custom_scheme_name(p_scheme_name)
    else null
  end;

  insert into public.clinical_sessions (user_id, scheme, custom_scheme_name, week_key)
  values (auth.uid(), p_scheme, v_scheme_name, v_week_key)
  returning id into v_session_id;

  return v_session_id;
end;
$$;

-- 5. 更新游客 start_guest_clinical_session RPC（兼容旧版单参调用）
create or replace function public.start_guest_clinical_session(
  p_scheme text,
  p_scheme_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session_id uuid;
  v_claim_token text;
  v_week_key text;
  v_scheme_name text;
begin
  if p_scheme not in ('ziranma', 'xiaohe', 'ms', 'sougou', 'abc', 'custom') then
    raise exception 'Invalid scheme: %', p_scheme;
  end if;

  v_claim_token := encode(gen_random_bytes(24), 'hex');
  v_week_key := to_char(now() at time zone 'Asia/Shanghai', 'IYYY-"W"IW');
  v_scheme_name := case
    when p_scheme = 'custom' then public.sanitize_custom_scheme_name(p_scheme_name)
    else null
  end;

  insert into public.guest_clinical_sessions (claim_token, scheme, custom_scheme_name, week_key)
  values (v_claim_token, p_scheme, v_scheme_name, v_week_key)
  returning id into v_session_id;

  return jsonb_build_object(
    'session_id', v_session_id,
    'claim_token', v_claim_token,
    'week_key', v_week_key
  );
end;
$$;

-- 6. 更新认领 RPC，保留 custom_scheme_name
create or replace function public.claim_guest_clinical_session(p_claim_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guest public.guest_clinical_sessions%rowtype;
  v_new_session_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_claim_token is null or length(trim(p_claim_token)) = 0 then
    return jsonb_build_object(
      'claimed', false,
      'reason', 'expired_or_already_claimed'
    );
  end if;

  update public.guest_clinical_sessions
  set
    claimed_at = now(),
    claimed_by = auth.uid()
  where claim_token = p_claim_token
    and is_verified = true
    and claimed_at is null
    and claim_expires_at > now()
  returning * into v_guest;

  if not found then
    return jsonb_build_object(
      'claimed', false,
      'reason', 'expired_or_already_claimed'
    );
  end if;

  insert into public.clinical_sessions (
    user_id,
    scheme,
    custom_scheme_name,
    week_key,
    started_at,
    submitted_at,
    wpm,
    accuracy,
    char_count,
    telemetry,
    is_verified
  )
  values (
    auth.uid(),
    v_guest.scheme,
    v_guest.custom_scheme_name,
    v_guest.week_key,
    v_guest.started_at,
    coalesce(v_guest.finished_at, now()),
    v_guest.wpm,
    v_guest.accuracy,
    v_guest.char_count,
    v_guest.telemetry,
    true
  )
  returning id into v_new_session_id;

  return jsonb_build_object(
    'claimed', true,
    'eligible', true,
    'session_id', v_new_session_id,
    'scheme', v_guest.scheme,
    'scheme_name', v_guest.custom_scheme_name,
    'week_key', v_guest.week_key,
    'wpm', v_guest.wpm,
    'accuracy', v_guest.accuracy
  );
end;
$$;

-- 7. 重建周度稳健榜视图（包含 custom_scheme_name）
drop view if exists public.v_weekly_steadiness_board;
create view public.v_weekly_steadiness_board as
with best_per_user as (
  select distinct on (cs.user_id, cs.scheme, cs.week_key)
    lp.callsign,
    cs.scheme,
    cs.custom_scheme_name,
    cs.week_key,
    cs.wpm,
    cs.accuracy,
    cs.submitted_at
  from public.clinical_sessions cs
  join public.leaderboard_profiles lp on lp.user_id = cs.user_id
  where cs.is_verified = true
    and cs.accuracy >= 90.0
    and lp.show_on_board = true
  order by cs.user_id, cs.scheme, cs.week_key, cs.wpm desc, cs.accuracy desc, cs.submitted_at asc
)
select
  row_number() over (partition by scheme, week_key order by wpm desc, accuracy desc, submitted_at asc) as rank_no,
  callsign,
  scheme,
  week_key,
  wpm,
  accuracy,
  submitted_at,
  custom_scheme_name
from best_per_user;

grant select on public.v_weekly_steadiness_board to anon, authenticated;

revoke all on function public.start_clinical_session(text, text) from public, anon;
grant execute on function public.start_clinical_session(text, text) to authenticated;

revoke all on function public.start_guest_clinical_session(text, text) from public;
grant execute on function public.start_guest_clinical_session(text, text) to anon, authenticated;
