import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  isGuestClaimExpired,
  upsertLeaderboardCallsign,
  validateCallsign,
  type LeaderboardProfile
} from '../core/leaderboard/clinicalService';
import type { SchemeId } from '../core/schemes/types';
import {
  applyEmailSuffix,
  clearOtpCooldown,
  getOtpCooldownRemainingSec,
  getSmartEmailSuggestions,
  loadLastLoginEmail,
  maskEmail,
  saveLastLoginEmail,
  sendEmailOtp,
  setOtpCooldown,
  signOutCloud,
  verifyEmailOtp,
  type SyncAuthState
} from '../core/sync/syncService';

export type LoginContext = 'claim' | 'backup' | 'default';

export interface LoginClaimContext {
  wpm: number;
  accuracy: number;
  predictedRank: number | null;
  claimExpiresAt: string;
}

interface SyncModalProps {
  open: boolean;
  authState: SyncAuthState;
  schemeId: SchemeId;
  leaderboardProfile: LeaderboardProfile | null;
  leaderboardProfileLoaded: boolean;
  onProfileSaved: (profile: LeaderboardProfile) => void;
  syncing: boolean;
  lastSyncedAt: number | null;
  onClose: () => void;
  onManualSync: () => void;
  onOpenBoard?: () => void;
  onToast: (msg: string) => void;
  claimBanner?: string | null;
  loginContext?: LoginContext;
  claimContext?: LoginClaimContext | null;
}

type AuthStep = 'email' | 'otp' | 'nickname';

const PREVIEW_MODE_NOTICE =
  '当前为本地预览模式，部署配置 Supabase 后自动激活';

export const SyncModal: React.FC<SyncModalProps> = ({
  open,
  authState,
  schemeId,
  leaderboardProfile,
  leaderboardProfileLoaded,
  onProfileSaved,
  syncing,
  lastSyncedAt,
  onClose,
  onManualSync,
  onOpenBoard,
  onToast,
  claimBanner,
  loginContext = 'default',
  claimContext = null
}) => {
  const [step, setStep] = useState<AuthStep>('email');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [sentEmail, setSentEmail] = useState('');
  const [countdown, setCountdown] = useState(() => getOtpCooldownRemainingSec());
  const [sendFallbackNotice, setSendFallbackNotice] = useState<string | null>(null);
  const [showSpamHint, setShowSpamHint] = useState(false);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const [callsignInput, setCallsignInput] = useState('');
  const [savingCallsign, setSavingCallsign] = useState(false);
  const [callsignError, setCallsignError] = useState('');

  const justVerifiedRef = useRef(false);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const otpInputRef = useRef<HTMLInputElement | null>(null);
  const callsignInputRef = useRef<HTMLInputElement | null>(null);

  const isActiveClaim = Boolean(
    loginContext === 'claim' &&
      claimContext &&
      !isGuestClaimExpired(claimContext.claimExpiresAt)
  );
  const isClaimFlow = isActiveClaim || Boolean(claimBanner);

  const suggestions = useMemo(
    () => getSmartEmailSuggestions(email, 3),
    [email]
  );

  // Resend cooldown timer (synced with persisted localStorage deadline)
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      const rem = getOtpCooldownRemainingSec();
      setCountdown(rem);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  // 15s delayed spam-folder hint in Step 2
  useEffect(() => {
    if (!open || step !== 'otp' || authState.user) {
      setShowSpamHint(false);
      return;
    }
    setShowSpamHint(false);
    const timer = window.setTimeout(() => {
      setShowSpamHint(true);
    }, 15000);
    return () => window.clearTimeout(timer);
  }, [open, step, authState.user]);

  // Reset / prefill when modal opens
  useEffect(() => {
    if (!open) {
      setCallsignError('');
      setSendFallbackNotice(null);
      setShowSpamHint(false);
      justVerifiedRef.current = false;
      return;
    }

    if (!authState.user) {
      setStep('email');
      setOtpCode('');
      setSendFallbackNotice(null);
      setCountdown(getOtpCooldownRemainingSec());
      justVerifiedRef.current = false;
      const lastEmail = loadLastLoginEmail();
      if (lastEmail) {
        setEmail((prev) => (prev.trim() ? prev : lastEmail));
      }
      window.setTimeout(() => emailInputRef.current?.focus(), 0);
    } else {
      setCallsignInput(leaderboardProfile?.callsign || '');
      if (claimBanner && leaderboardProfileLoaded && !leaderboardProfile?.callsign) {
        setStep('nickname');
        window.setTimeout(() => callsignInputRef.current?.focus(), 0);
      }
    }
  }, [open]);

  // Transition after OTP verification or claim-redirect login
  useEffect(() => {
    if (!open || !authState.user || !leaderboardProfileLoaded) return;
    setCallsignInput(leaderboardProfile?.callsign || '');

    if (justVerifiedRef.current || claimBanner) {
      if (!leaderboardProfile?.callsign) {
        setStep('nickname');
        window.setTimeout(() => callsignInputRef.current?.focus(), 0);
      } else {
        justVerifiedRef.current = false;
        onClose();
      }
    }
  }, [
    open,
    authState.user,
    leaderboardProfileLoaded,
    leaderboardProfile?.callsign,
    claimBanner,
    onClose
  ]);

  // Focus OTP input when entering Step 2
  useEffect(() => {
    if (open && step === 'otp' && !authState.user) {
      window.setTimeout(() => otpInputRef.current?.focus(), 0);
    }
  }, [open, step, authState.user]);

  if (!open) return null;

  const handleSelectSuffix = (suffix: string) => {
    const next = applyEmailSuffix(email, suffix);
    if (next) {
      setEmail(next);
    }
    emailInputRef.current?.focus();
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!authState.configured) {
      onToast(PREVIEW_MODE_NOTICE);
      return;
    }
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      onToast('请输入有效的邮箱地址');
      emailInputRef.current?.focus();
      return;
    }
    if (sending) return;
    const activeCooldown = getOtpCooldownRemainingSec();
    if (activeCooldown > 0) {
      setCountdown(activeCooldown);
      if (sentEmail && sentEmail === trimmed) {
        setStep('otp');
      } else {
        onToast(`请 ${activeCooldown} 秒后再试`);
      }
      return;
    }

    setSendFallbackNotice(null);
    setSending(true);
    const res = await sendEmailOtp(trimmed);
    setSending(false);
    if (res.ok) {
      saveLastLoginEmail(trimmed);
      setSentEmail(trimmed);
      setOtpCode('');
      setCountdown(setOtpCooldown());
      setStep('otp');
    } else {
      if (res.isRateLimited) {
        setCountdown(setOtpCooldown());
        setSendFallbackNotice(
          res.error ||
            '今日验证通道繁忙，请直接以游客身份继续练习，成绩将暂存本地，稍后登录后可认领'
        );
      } else {
        onToast(res.error || '发送失败，请稍后再试');
      }
    }
  };

  const handleResendOtp = async () => {
    const activeCooldown = getOtpCooldownRemainingSec();
    if (activeCooldown > 0 || sending) {
      if (activeCooldown > 0) setCountdown(activeCooldown);
      return;
    }
    const targetEmail = (sentEmail || email).trim();
    if (!targetEmail) return;
    setSendFallbackNotice(null);
    setSending(true);
    const res = await sendEmailOtp(targetEmail);
    setSending(false);
    if (res.ok) {
      setCountdown(setOtpCooldown());
      setShowSpamHint(false);
      onToast('验证码已重新发送');
    } else {
      if (res.isRateLimited) {
        setCountdown(setOtpCooldown());
        setSendFallbackNotice(
          res.error ||
            '今日验证通道繁忙，请直接以游客身份继续练习，成绩将暂存本地，稍后登录后可认领'
        );
      } else {
        onToast(res.error || '重发失败，请稍后再试');
      }
    }
  };

  const handleVerifyOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!authState.configured) {
      onToast(PREVIEW_MODE_NOTICE);
      return;
    }
    const targetEmail = (sentEmail || email).trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setStep('email');
      return;
    }
    if (!/^\d{6}$|^\d{8}$/.test(otpCode.trim())) {
      onToast('请输入 6 位或 8 位数字验证码');
      otpInputRef.current?.focus();
      return;
    }
    if (verifying) return;

    setVerifying(true);
    justVerifiedRef.current = true;
    const res = await verifyEmailOtp(targetEmail, otpCode);
    setVerifying(false);
    if (res.ok) {
      saveLastLoginEmail(targetEmail);
      clearOtpCooldown();
      setOtpCode('');
      setCountdown(0);
      setSendFallbackNotice(null);
    } else {
      justVerifiedRef.current = false;
      onToast(res.error || '验证码错误或已过期，请重试');
    }
  };

  const handleSaveNickname = async (
    e: React.FormEvent,
    closeAfterSave: boolean
  ) => {
    e.preventDefault();
    if (!authState.user || savingCallsign) return;
    const check = validateCallsign(callsignInput);
    if (!check.ok) {
      setCallsignError(check.error || '代号长度需为 2–16 个字符');
      return;
    }
    setCallsignError('');
    setSavingCallsign(true);
    const res = await upsertLeaderboardCallsign({
      userId: authState.user.id,
      callsign: check.value,
      schemeId,
      showOnBoard: leaderboardProfile?.show_on_board ?? true
    });
    setSavingCallsign(false);
    if (res.ok && res.profile) {
      onProfileSaved(res.profile);
      onToast(`榜单代号「${res.profile.callsign}」已保存`);
      if (closeAfterSave) {
        justVerifiedRef.current = false;
        if (isClaimFlow && onOpenBoard) {
          onOpenBoard();
        } else {
          onClose();
        }
      }
    } else {
      setCallsignError(res.error || '保存代号失败，请稍后重试');
    }
  };

  const renderSignedOutSteps = () => {
    if (step === 'otp') {
      return (
        <div key="otp" className="auth-step-view">
          <button
            type="button"
            className="auth-back-link"
            onClick={() => {
              setStep('email');
              setOtpCode('');
              setShowSpamHint(false);
            }}
          >
            ← 更换邮箱
          </button>

          <div className="auth-header">
            <h2 className="auth-title">输入验证码</h2>
            <p className="auth-subtitle">已发送至 {sentEmail || email.trim()}</p>
            {showSpamHint && (
              <p className="auth-spam-hint">未收到请检查垃圾箱</p>
            )}
          </div>

          <form className="auth-form" onSubmit={(e) => void handleVerifyOtp(e)}>
            <input
              ref={otpInputRef}
              id="sync-otp-input"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={8}
              className="auth-input auth-otp-input"
              placeholder="······"
              aria-label="邮箱数字验证码"
              value={otpCode}
              onChange={(e) =>
                setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 8))
              }
            />

            <button
              type="submit"
              className={`auth-submit-btn ${
                !authState.configured ? 'btn-disabled-soft' : ''
              }`}
              disabled={verifying}
            >
              {verifying ? '验证中...' : '验证并登录'}
            </button>
          </form>

          <div className="auth-footer-action">
            {countdown > 0 ? (
              <span className="tabular-nums">{countdown}s 后重新发送</span>
            ) : (
              <button
                type="button"
                className="auth-text-btn"
                disabled={sending}
                onClick={() => void handleResendOtp()}
              >
                {sending ? '发送中...' : '重新发送验证码'}
              </button>
            )}
          </div>
        </div>
      );
    }

    return (
      <div key="email" className="auth-step-view">
        {isActiveClaim && claimContext && (
          <div className="auth-claim-badge tabular-nums">
            {claimContext.predictedRank !== null
              ? `本周第 ${claimContext.predictedRank} 名待认领 · ${claimContext.wpm.toFixed(1)} WPM`
              : '60s 达标成绩待认领'}
          </div>
        )}

        <div className="auth-header">
          <div className="auth-eyebrow">双拼诊所</div>
          <h2 className="auth-title">
            {isActiveClaim ? '登录并认领成绩' : '登录或注册'}
          </h2>
          <p className="auth-subtitle">输入邮箱获取验证码，免设密码</p>
        </div>

        <form className="auth-form" onSubmit={(e) => void handleSendOtp(e)}>
          <div>
            <input
              ref={emailInputRef}
              id="sync-email-input"
              type="email"
              autoComplete="email"
              autoFocus
              className="auth-input"
              placeholder="name@example.com"
              aria-label="邮箱地址"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {suggestions.length > 0 && (
              <div className="auth-suffix-bar" aria-label="邮箱后缀建议">
                {suggestions.map((suffix) => (
                  <button
                    key={suffix}
                    type="button"
                    className="auth-suffix-chip"
                    onClick={() => handleSelectSuffix(suffix)}
                  >
                    {suffix}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            className={`auth-submit-btn ${
              !authState.configured || (countdown > 0 && sentEmail !== email.trim())
                ? 'btn-disabled-soft'
                : ''
            }`}
            disabled={sending || (countdown > 0 && sentEmail !== email.trim())}
          >
            {sending
              ? '发送中...'
              : countdown > 0 && sentEmail !== email.trim()
                ? `${countdown}s 后可再次获取`
                : '继续'}
          </button>
        </form>

        {sendFallbackNotice && (
          <div className="auth-preview-note" role="status">
            <div>{sendFallbackNotice}</div>
            <button
              type="button"
              className="auth-text-btn"
              style={{ marginTop: 6 }}
              onClick={onClose}
            >
              以游客身份继续练习 →
            </button>
          </div>
        )}

        {!authState.configured && (
          <div className="auth-preview-note">{PREVIEW_MODE_NOTICE}</div>
        )}

        <p className="auth-footnote">榜单仅展示自定义代号，不公开邮箱</p>
      </div>
    );
  };

  const renderSignedInView = () => {
    if (step === 'nickname') {
      return (
        <div key="nickname" className="auth-step-view">
          <div className="auth-header">
            <div className="auth-eyebrow">双拼诊所</div>
            <h2 className="auth-title">设置你的榜单代号</h2>
            <p className="auth-subtitle">2–16 个字符，将显示在周度稳健榜中</p>
          </div>

          <form
            className="auth-form"
            onSubmit={(e) => void handleSaveNickname(e, true)}
          >
            <div>
              <input
                ref={callsignInputRef}
                id="sync-nickname-input"
                type="text"
                maxLength={16}
                autoFocus
                className="auth-input"
                placeholder="输入 2–16 字代号"
                aria-label="榜单代号"
                value={callsignInput}
                onChange={(e) => {
                  setCallsignInput(e.target.value);
                  if (callsignError) setCallsignError('');
                }}
              />
              {callsignError && (
                <div className="auth-field-error">{callsignError}</div>
              )}
            </div>

            <button
              type="submit"
              className="auth-submit-btn"
              disabled={savingCallsign}
            >
              {savingCallsign
                ? '保存中...'
                : isClaimFlow
                  ? '保存并查看榜单'
                  : '完成并进入'}
            </button>
          </form>

          <div className="auth-footer-action">
            <button
              type="button"
              className="auth-text-btn"
              onClick={() => {
                justVerifiedRef.current = false;
                onClose();
              }}
            >
              暂时跳过
            </button>
          </div>
        </div>
      );
    }

    return (
      <div key="account" className="auth-step-view">
        <div className="auth-header">
          <div className="auth-eyebrow">双拼诊所</div>
          <h2 className="auth-title">账号与同步</h2>
        </div>

        <div className="auth-account-rows">
          <form
            className="auth-account-row"
            onSubmit={(e) => void handleSaveNickname(e, false)}
          >
            <label className="auth-row-label" htmlFor="sync-callsign-input">
              榜单代号
            </label>
            <div className="auth-row-edit">
              <input
                id="sync-callsign-input"
                type="text"
                maxLength={16}
                className="auth-input auth-input-compact"
                placeholder="2–16 字代号"
                value={callsignInput}
                onChange={(e) => {
                  setCallsignInput(e.target.value);
                  if (callsignError) setCallsignError('');
                }}
              />
              <button
                type="submit"
                className="auth-inline-btn"
                disabled={savingCallsign}
              >
                {savingCallsign ? '保存中' : '保存'}
              </button>
            </div>
            {callsignError && (
              <div className="auth-field-error">{callsignError}</div>
            )}
          </form>

          <div className="auth-account-row auth-account-row-inline">
            <span className="auth-row-label">当前邮箱</span>
            <span className="auth-row-muted tabular-nums">
              {maskEmail(authState.user?.email)}
            </span>
          </div>

          <div className="auth-account-row auth-account-row-inline">
            <div className="auth-sync-status">
              <span className="auth-row-label">云端同步</span>
              <span className="auth-row-muted tabular-nums">
                {syncing
                  ? '同步中...'
                  : lastSyncedAt
                    ? `已同步 ${new Date(lastSyncedAt).toLocaleTimeString()}`
                    : '已连接'}
              </span>
            </div>
            <div className="auth-account-actions">
              <button
                type="button"
                className="auth-text-btn"
                disabled={syncing}
                onClick={onManualSync}
              >
                立即同步
              </button>
              <button
                type="button"
                className="auth-signout-btn"
                onClick={async () => {
                  await signOutCloud();
                  onToast('已退出登录（本地数据保留）');
                  onClose();
                }}
              >
                退出登录
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="登录或同步账号"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="auth-modal-card">
        <button
          type="button"
          className="auth-close-btn"
          onClick={onClose}
          aria-label="关闭"
        >
          ×
        </button>
        {authState.user ? renderSignedInView() : renderSignedOutSteps()}
      </div>
    </div>
  );
};
