-- 双拼诊所 (Shuangpin Pulse) · 游客 60 秒压测匿名锁分与凭 Token 认领迁移脚本
-- 请在 Supabase Dashboard -> SQL Editor 中执行本文件（增量执行，不改动现有表结构与 RLS）

-- 1. 轻量匿名暂存表：严禁向 anon / authenticated 开放任何直接读写策略，全部走 SECURITY DEFINER RPC
create table if not exists public.guest_clinical_sessions (
  id uuid primary key default gen_random_uuid(),
  claim_token text unique not null,
  scheme text not null check (scheme in ('ziranma', 'xiaohe', 'ms', 'sougou', 'abc')),
  week_key text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  claim_expires_at timestamptz,
  claimed_at timestamptz,
  claimed_by uuid references auth.users(id) on delete set null,
  wpm numeric(5,1),
  accuracy numeric(5,2),
  char_count int,
  telemetry jsonb,
  is_verified boolean not null default false
);

create index if not exists idx_guest_sessions_expires
  on public.guest_clinical_sessions (claim_expires_at)
  where claimed_at is null;

alter table public.guest_clinical_sessions enable row level security;

revoke all on table public.guest_clinical_sessions from public, anon, authenticated;

-- 2. RPC：游客首键无感锁分（生成高熵 claim_token 并记录服务端 started_at）
create or replace function public.start_guest_clinical_session(p_scheme text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session_id uuid;
  v_claim_token text;
  v_week_key text;
begin
  if p_scheme not in ('ziranma', 'xiaohe', 'ms', 'sougou', 'abc') then
    raise exception 'Invalid scheme: %', p_scheme;
  end if;

  v_claim_token := encode(gen_random_bytes(24), 'hex');
  v_week_key := to_char(now() at time zone 'Asia/Shanghai', 'IYYY-"W"IW');

  insert into public.guest_clinical_sessions (claim_token, scheme, week_key)
  values (v_claim_token, p_scheme, v_week_key)
  returning id into v_session_id;

  return jsonb_build_object(
    'session_id', v_session_id,
    'claim_token', v_claim_token,
    'week_key', v_week_key
  );
end;
$$;

-- 3. RPC：60 秒归零瞬间服务端验真（沿用 58-75s 与动力学防作弊规则，达标 >= 90% 发放 15 分钟认领凭证）
create or replace function public.finish_guest_clinical_session(
  p_session_id uuid,
  p_claim_token text,
  p_wpm numeric,
  p_accuracy numeric,
  p_char_count int,
  p_telemetry jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.guest_clinical_sessions%rowtype;
  v_elapsed_sec numeric;
  v_std_iki numeric;
  v_valid boolean := true;
  v_verified boolean := false;
  v_expires_at timestamptz := null;
  v_reason text := null;
begin
  select * into v_session
  from public.guest_clinical_sessions
  where id = p_session_id
    and claim_token = p_claim_token
    and finished_at is null
  for update;

  if not found then
    return jsonb_build_object(
      'eligible', false,
      'is_verified', false,
      'reason', 'invalid_or_finished'
    );
  end if;

  v_elapsed_sec := extract(epoch from (now() - v_session.started_at));
  v_std_iki := coalesce((p_telemetry->>'std_iki')::numeric, 0);

  if v_elapsed_sec < 58 or v_elapsed_sec > 75 then
    v_valid := false;
    v_reason := 'elapsed_out_of_range';
  elsif p_wpm is null or p_wpm <= 0 or p_wpm > 220 or p_accuracy is null or p_accuracy < 0 or p_accuracy > 100 then
    v_valid := false;
    v_reason := 'invalid_metrics';
  elsif p_char_count is null or abs(p_char_count - p_wpm) > 5 then
    v_valid := false;
    v_reason := 'char_count_mismatch';
  elsif v_std_iki < 12 then
    v_valid := false;
    v_reason := 'telemetry_unverified';
  elsif p_accuracy < 90.0 then
    v_valid := false;
    v_reason := 'accuracy_below_threshold';
  end if;

  if v_valid then
    v_verified := true;
    v_expires_at := now() + interval '15 minutes';
  end if;

  update public.guest_clinical_sessions
  set
    finished_at = now(),
    wpm = p_wpm,
    accuracy = p_accuracy,
    char_count = p_char_count,
    telemetry = p_telemetry,
    is_verified = v_verified,
    claim_expires_at = v_expires_at
  where id = p_session_id;

  if v_verified then
    return jsonb_build_object(
      'eligible', true,
      'is_verified', true,
      'claim_expires_at', v_expires_at
    );
  end if;

  return jsonb_build_object(
    'eligible', false,
    'is_verified', false,
    'reason', coalesce(v_reason, 'unverified')
  );
end;
$$;

-- 4. RPC：登录后凭一次性 claim_token 原子认领并正式写入 clinical_sessions (is_verified = true)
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
    'week_key', v_guest.week_key,
    'wpm', v_guest.wpm,
    'accuracy', v_guest.accuracy
  );
end;
$$;

revoke all on function public.start_guest_clinical_session(text) from public;
grant execute on function public.start_guest_clinical_session(text) to anon, authenticated;

revoke all on function public.finish_guest_clinical_session(uuid, text, numeric, numeric, int, jsonb) from public;
grant execute on function public.finish_guest_clinical_session(uuid, text, numeric, numeric, int, jsonb) to anon, authenticated;

revoke all on function public.claim_guest_clinical_session(text) from public, anon;
grant execute on function public.claim_guest_clinical_session(text) to authenticated;
