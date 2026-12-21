-- 双拼诊所 (Shuangpin Pulse) · 60 秒周榜防作弊服务端硬性校验加固
-- 请在 Supabase Dashboard -> SQL Editor 中增量执行本迁移脚本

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
  v_mean_iki numeric;
  v_min_iki numeric;
  v_sample_count int;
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
  v_mean_iki := coalesce((p_telemetry->>'mean_iki')::numeric, 0);
  v_min_iki := coalesce((p_telemetry->>'min_iki')::numeric, 0);
  v_sample_count := coalesce((p_telemetry->>'sample_count')::int, 0);

  if v_elapsed_sec < 58 or v_elapsed_sec > 75 then
    v_valid := false;
    v_reason := 'elapsed_out_of_range';
  elsif p_wpm is null or p_wpm <= 0 or p_wpm > 200 or p_accuracy is null or p_accuracy < 0 or p_accuracy > 100 then
    v_valid := false;
    v_reason := 'unverified';
  elsif p_char_count is null or abs(p_char_count - p_wpm) > 5 then
    v_valid := false;
    v_reason := 'unverified';
  elsif p_char_count >= 10 and v_sample_count < floor(p_char_count * 1.4) then
    v_valid := false;
    v_reason := 'unverified';
  elsif v_sample_count >= 10 and v_min_iki < 5 then
    v_valid := false;
    v_reason := 'unverified';
  elsif v_sample_count >= 15 and v_std_iki < 12 then
    v_valid := false;
    v_reason := 'unverified';
  elsif v_sample_count >= 20 and v_mean_iki < 120 then
    v_valid := false;
    v_reason := 'unverified';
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

create or replace function public.submit_clinical_session(
  p_session_id uuid,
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
  v_session public.clinical_sessions%rowtype;
  v_elapsed_sec numeric;
  v_std_iki numeric;
  v_mean_iki numeric;
  v_min_iki numeric;
  v_sample_count int;
  v_verified boolean := true;
  v_eligible boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_session
  from public.clinical_sessions
  where id = p_session_id
    and user_id = auth.uid()
    and submitted_at is null
  for update;

  if not found then
    return jsonb_build_object('status', 'invalid_or_submitted', 'eligible', false);
  end if;

  v_elapsed_sec := extract(epoch from (now() - v_session.started_at));
  v_std_iki := coalesce((p_telemetry->>'std_iki')::numeric, 0);
  v_mean_iki := coalesce((p_telemetry->>'mean_iki')::numeric, 0);
  v_min_iki := coalesce((p_telemetry->>'min_iki')::numeric, 0);
  v_sample_count := coalesce((p_telemetry->>'sample_count')::int, 0);

  if v_elapsed_sec < 58 or v_elapsed_sec > 75 then
    v_verified := false;
  elsif p_wpm is null or p_wpm <= 0 or p_wpm > 200 or p_accuracy is null or p_accuracy < 0 or p_accuracy > 100 then
    v_verified := false;
  elsif p_char_count is null or abs(p_char_count - p_wpm) > 5 then
    v_verified := false;
  elsif p_char_count >= 10 and v_sample_count < floor(p_char_count * 1.4) then
    v_verified := false;
  elsif v_sample_count >= 10 and v_min_iki < 5 then
    v_verified := false;
  elsif v_sample_count >= 15 and v_std_iki < 12 then
    v_verified := false;
  elsif v_sample_count >= 20 and v_mean_iki < 120 then
    v_verified := false;
  end if;

  v_eligible := v_verified and (p_accuracy >= 90.0);

  update public.clinical_sessions
  set
    submitted_at = now(),
    wpm = p_wpm,
    accuracy = p_accuracy,
    char_count = p_char_count,
    telemetry = p_telemetry,
    is_verified = v_verified
  where id = p_session_id;

  return jsonb_build_object(
    'status', 'recorded',
    'eligible', v_eligible
  );
end;
$$;
