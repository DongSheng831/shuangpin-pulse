import React, { useEffect, useState } from 'react';
import {
  BOARD_MIN_ACCURACY,
  fetchWeeklySteadinessBoard,
  formatIssueLabel,
  predictWeeklyRank,
  resolveGuestResultActionState,
  upsertLeaderboardCallsign,
  validateCallsign,
  type ClinicalRunSummary,
  type GuestVerifyState,
  type LeaderboardProfile,
  type PendingGuestClaim
} from '../core/leaderboard/clinicalService';
import { RetentionHintLine } from './RetentionHintLine';

export interface ClinicalSubmitState {
  status: 'idle' | 'submitting' | 'recorded' | 'error';
  eligible?: boolean;
  error?: string;
}

interface ClinicalResultModalProps {
  open: boolean;
  result: ClinicalRunSummary | null;
  schemeName: string;
  isSignedIn: boolean;
  userId: string | null;
  submitState: ClinicalSubmitState;
  guestVerifyState: GuestVerifyState;
  profile: LeaderboardProfile | null;
  profileLoaded: boolean;
  onProfileSaved: (profile: LeaderboardProfile) => void;
  onOpenSync: () => void;
  onClaimAndOpenSync: (claim: PendingGuestClaim, predictedRank: number | null) => void;
  onOpenBoard: () => void;
  onRetry: () => void;
  onExitClinical: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const ClinicalResultModal: React.FC<ClinicalResultModalProps> = ({
  open,
  result,
  schemeName,
  isSignedIn,
  userId,
  submitState,
  guestVerifyState,
  profile,
  profileLoaded,
  onProfileSaved,
  onOpenSync,
  onClaimAndOpenSync,
  onOpenBoard,
  onRetry,
  onExitClinical,
  onClose,
  onToast
}) => {
  const [callsignInput, setCallsignInput] = useState('');
  const [savingCallsign, setSavingCallsign] = useState(false);
  const [callsignError, setCallsignError] = useState('');
  const [predictedRank, setPredictedRank] = useState<number | null>(null);

  useEffect(() => {
    if (!open) {
      setCallsignInput('');
      setCallsignError('');
      setSavingCallsign(false);
      setPredictedRank(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open || isSignedIn || !result) {
      setPredictedRank(null);
      return;
    }
    const actionState = resolveGuestResultActionState({
      isSignedIn,
      charCount: result.charCount,
      accuracy: result.accuracy,
      guestVerifyState
    });
    if (actionState !== 'verifying' && actionState !== 'claimable') {
      setPredictedRank(null);
      return;
    }

    let active = true;
    void fetchWeeklySteadinessBoard(result.schemeId, result.weekKey).then((res) => {
      if (!active) return;
      if (res.ok) {
        setPredictedRank(
          predictWeeklyRank(res.entries, result.wpm, result.accuracy)
        );
      } else {
        setPredictedRank(null);
      }
    });

    return () => {
      active = false;
    };
  }, [open, isSignedIn, result, guestVerifyState]);

  if (!open || !result) return null;

  const issueLabel = formatIssueLabel(result.weekKey, result.schemeId);
  const needsCallsign = isSignedIn && Boolean(userId) && profileLoaded && !profile?.callsign;
  const guestActionState = resolveGuestResultActionState({
    isSignedIn,
    charCount: result.charCount,
    accuracy: result.accuracy,
    guestVerifyState
  });
  const accGap = Math.max(0, BOARD_MIN_ACCURACY - result.accuracy);

  const handleSaveCallsign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || savingCallsign) return;
    const check = validateCallsign(callsignInput);
    if (!check.ok) {
      setCallsignError(check.error || '代号格式无效');
      return;
    }
    setCallsignError('');
    setSavingCallsign(true);
    const res = await upsertLeaderboardCallsign({
      userId,
      callsign: check.value,
      schemeId: result.schemeId,
      showOnBoard: true
    });
    setSavingCallsign(false);
    if (res.ok && res.profile) {
      onProfileSaved(res.profile);
      onToast(`榜单代号「${res.profile.callsign}」已保存`);
    } else {
      setCallsignError(res.error || '保存代号失败，请稍后重试');
    }
  };

  const renderSignedInStatus = () => {
    if (submitState.status === 'submitting') {
      return (
        <div className="clinical-status-box">
          正在校验击键节律并同步成绩至云端...
        </div>
      );
    }
    if (submitState.status === 'error') {
      return (
        <div className="clinical-status-box error">
          {submitState.error || '云端同步失败'} · 本地 60 秒成绩已保留
        </div>
      );
    }
    if (submitState.status === 'recorded') {
      if (submitState.eligible) {
        return (
          <div className="clinical-status-box eligible">
            <div>已通过 60 秒稳健校验（准确率 ≥ {BOARD_MIN_ACCURACY.toFixed(2)}%）</div>
            {profile?.callsign ? (
              <div className="clinical-status-sub">
                {profile.show_on_board
                  ? `已以代号「${profile.callsign}」计入 ${issueLabel} 榜单`
                  : `当前已开启「隐藏我的上榜记录」，成绩仅自己可见`}
              </div>
            ) : (
              <div className="clinical-status-sub">
                设置 2–16 字代号后即可展示在本周稳健榜
              </div>
            )}
          </div>
        );
      }

      let reason = '本轮成绩已记录至本地档案，暂未计入本周公开稳健榜';
      if (result.charCount <= 0) {
        reason = '本轮未完成有效汉字，未计入周度稳健榜';
      } else if (result.accuracy < BOARD_MIN_ACCURACY) {
        reason = `准确率未达 ${BOARD_MIN_ACCURACY.toFixed(2)}% 入榜门槛，成绩已留存本地与云端记录`;
      }
      return <div className="clinical-status-box">{reason}</div>;
    }
    return null;
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="60 秒临床压测报告"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel narrow">
        <div className="modal-head">
          <div>
            <div className="board-issue-eyebrow">{issueLabel}</div>
            <div className="modal-title">60 秒临床压测报告 · {schemeName}</div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="stat-row">
            <div className="stat-box">
              <div className="stat-label">速度 WPM</div>
              <div className="stat-val tabular-nums">
                {result.wpm.toFixed(1)}{' '}
                <span style={{ fontSize: 12, fontWeight: 400 }}>字/分</span>
              </div>
            </div>
            <div className="stat-box">
              <div className="stat-label">准确率 ACC</div>
              <div
                className="stat-val tabular-nums"
                style={{
                  color:
                    result.accuracy >= BOARD_MIN_ACCURACY
                      ? 'var(--pine)'
                      : 'var(--vermilion)'
                }}
              >
                {result.accuracy.toFixed(2)}%
              </div>
              {!isSignedIn && result.accuracy < BOARD_MIN_ACCURACY && (
                <div className="clinical-gap-hint tabular-nums">
                  距本周入榜（{BOARD_MIN_ACCURACY}%）仅差 {accGap.toFixed(2)}%
                </div>
              )}
            </div>
            <div className="stat-box">
              <div className="stat-label">完成字数</div>
              <div className="stat-val tabular-nums">
                {result.charCount}{' '}
                <span style={{ fontSize: 12, fontWeight: 400 }}>字</span>
              </div>
              <div className="stat-sub tabular-nums">错 {result.wrongCount} 次</div>
            </div>
          </div>

          <div className="telemetry-strip tabular-nums">
            <span>MEAN IKI {result.telemetry.mean_iki.toFixed(1)}ms</span>
            <span>STD {result.telemetry.std_iki.toFixed(1)}ms</span>
            <span>MIN {result.telemetry.min_iki.toFixed(1)}ms</span>
            <span>SAMPLES {result.telemetry.sample_count}</span>
            <span>BLUR {result.telemetry.blur_count}</span>
          </div>

          {result.wrongChars.length > 0 && (
            <div>
              <div className="field-label">本轮出错汉字</div>
              <div className="chip-wrap">
                {result.wrongChars.map((ch) => (
                  <span key={ch} className="word-chip stubborn">
                    {ch}
                  </span>
                ))}
              </div>
            </div>
          )}

          {isSignedIn && renderSignedInStatus()}

          {needsCallsign && (
            <form className="inline-callsign-box" onSubmit={handleSaveCallsign}>
              <label className="field-label" htmlFor="clinical-callsign-input">
                设置榜单代号（2–16 字），保存后即可上榜
              </label>
              <div className="inline-callsign-row">
                <input
                  id="clinical-callsign-input"
                  type="text"
                  maxLength={16}
                  className="field-input"
                  placeholder="输入你的代号（2–16 字）"
                  value={callsignInput}
                  onChange={(e) => {
                    setCallsignInput(e.target.value);
                    if (callsignError) setCallsignError('');
                  }}
                />
                <button
                  type="submit"
                  className="btn-mag primary"
                  style={{ whiteSpace: 'nowrap' }}
                  disabled={savingCallsign}
                >
                  {savingCallsign ? '保存中...' : '保存并上榜'}
                </button>
              </div>
              {callsignError && (
                <div style={{ fontSize: 12, color: 'var(--vermilion)' }}>{callsignError}</div>
              )}
            </form>
          )}

          {guestActionState === 'verifying' && (
            <div className="clinical-status-box">
              正在完成服务端 60 秒计时验真...
            </div>
          )}

          {guestActionState === 'claimable' && (
            <div className="clinical-status-box eligible">
              成绩已达标（≥ {BOARD_MIN_ACCURACY}%）· 未登录仅存本机，15 分钟内登录将自动认领本轮成绩上榜
            </div>
          )}

          {guestActionState === 'unverified_fallback' && (
            <>
              <div className="clinical-status-box">
                本轮未完成服务端计时验证 · 登录后再打一轮 60s 即可参与本周稳健榜
              </div>
              <div className="guest-nudge-line">
                <span>登录后下次 60 秒压测将自动计时上榜并同步错字病历</span>
                <button type="button" className="link-subtle" onClick={onOpenSync}>
                  登录同步
                </button>
              </div>
            </>
          )}

          {guestActionState === 'below_threshold' && (
            <div className="guest-nudge-line">
              <span>
                {result.wrongCount > 0
                  ? `登录可永久保存本轮 ${result.wrongCount} 个错字病历，换设备接着练`
                  : '登录可云端同步你的练习记录与诊断档案'}
              </span>
              <button type="button" className="link-subtle" onClick={onOpenSync}>
                登录同步
              </button>
            </div>
          )}

          <RetentionHintLine />
        </div>

        <div className="modal-foot">
          <button type="button" className="btn-mag" onClick={onOpenBoard}>
            查看周度稳健榜
          </button>
          <button type="button" className="btn-mag" onClick={onExitClinical}>
            返回常规练习
          </button>
          {guestActionState === 'claimable' && guestVerifyState.claim ? (
            <>
              <button type="button" className="btn-mag" onClick={onRetry}>
                再来一轮 60s
              </button>
              <button
                type="button"
                className="btn-mag primary"
                onClick={() => onClaimAndOpenSync(guestVerifyState.claim!, predictedRank)}
              >
                {predictedRank !== null
                  ? `登录认领本周第 ${predictedRank} 名`
                  : '登录并写入本周稳健榜'}
              </button>
            </>
          ) : (
            <button type="button" className="btn-mag primary" onClick={onRetry}>
              再来一轮 60s
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
