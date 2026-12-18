import React, { useEffect, useRef, useState } from 'react';
import {
  clearPendingCallsign,
  formatClaimRemaining,
  loadPendingCallsign,
  savePendingCallsign,
  upsertLeaderboardCallsign,
  validateCallsign,
  type LeaderboardProfile
} from '../core/leaderboard/clinicalService';
import type { SchemeId } from '../core/schemes/types';
import {
  applyEmailSuffix,
  deleteCloudArchive,
  EMAIL_SUFFIX_OPTIONS,
  loadLastLoginEmail,
  maskEmail,
  saveLastLoginEmail,
  sendEmailOtp,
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

export interface LoginBackupContext {
  sessionCount: number;
  wrongCharCount: number;
  slowKeyCount: number;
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
  onExportJson: () => void;
  onImportJson: (jsonStr: string) => void;
  onToast: (msg: string) => void;
  claimBanner?: string | null;
  loginContext?: LoginContext;
  claimContext?: LoginClaimContext | null;
  backupContext?: LoginBackupContext | null;
}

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
  onExportJson,
  onImportJson,
  onToast,
  claimBanner,
  loginContext = 'default',
  claimContext = null,
  backupContext = null
}) => {
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [sentEmail, setSentEmail] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [confirmDeleteCloud, setConfirmDeleteCloud] = useState(false);
  const [deletingCloud, setDeletingCloud] = useState(false);
  const [callsignInput, setCallsignInput] = useState('');
  const [savingCallsign, setSavingCallsign] = useState(false);
  const [callsignError, setCallsignError] = useState('');
  const [preCallsign, setPreCallsign] = useState('');
  const [preCallsignError, setPreCallsignError] = useState('');
  const [remainingLabel, setRemainingLabel] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((c) => (c > 1 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  useEffect(() => {
    if (!open) {
      setConfirmDeleteCloud(false);
      setCallsignError('');
      setPreCallsignError('');
    } else {
      setCallsignInput(leaderboardProfile?.callsign || '');
      if (!authState.user) {
        const lastEmail = loadLastLoginEmail();
        if (lastEmail) {
          setEmail((prev) => (prev.trim() ? prev : lastEmail));
        }
        setPreCallsign(loadPendingCallsign() || '');
        setPreCallsignError('');
      }
    }
  }, [open, leaderboardProfile?.callsign, authState.user]);

  useEffect(() => {
    if (
      !open ||
      authState.user ||
      loginContext !== 'claim' ||
      !claimContext?.claimExpiresAt
    ) {
      setRemainingLabel(null);
      return;
    }
    const updateRemaining = () => {
      setRemainingLabel(formatClaimRemaining(claimContext.claimExpiresAt));
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [open, authState.user, loginContext, claimContext?.claimExpiresAt]);

  if (!open) return null;

  const handleSelectEmailSuffix = (suffix: string) => {
    const next = applyEmailSuffix(email, suffix);
    if (next) {
      setEmail(next);
    }
    emailInputRef.current?.focus();
  };

  const handleSendOtp = async () => {
    if (!authState.configured) {
      onToast(PREVIEW_MODE_NOTICE);
      return;
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      onToast('请输入有效的邮箱地址（支持 QQ / 163 / 126 等邮箱）');
      return;
    }
    const trimmedPreCallsign = preCallsign.trim();
    if (trimmedPreCallsign) {
      const check = validateCallsign(trimmedPreCallsign);
      if (!check.ok) {
        setPreCallsignError(check.error || '代号长度需为 2–16 个字符');
        return;
      }
      savePendingCallsign(check.value);
    } else {
      clearPendingCallsign();
    }
    setPreCallsignError('');
    if (countdown > 0 || sending) return;

    setSending(true);
    const res = await sendEmailOtp(trimmedEmail);
    setSending(false);
    if (res.ok) {
      saveLastLoginEmail(trimmedEmail);
      setOtpSent(true);
      setSentEmail(trimmedEmail);
      setCountdown(60);
      onToast('验证码已发送至邮箱，请查收');
    } else {
      onToast(res.error || '发送失败，请稍后再试');
    }
  };

  const handleVerifyOtp = async () => {
    if (!authState.configured) {
      onToast(PREVIEW_MODE_NOTICE);
      return;
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      onToast('请先输入有效的邮箱地址');
      return;
    }
    const trimmedPreCallsign = preCallsign.trim();
    if (trimmedPreCallsign) {
      const check = validateCallsign(trimmedPreCallsign);
      if (!check.ok) {
        setPreCallsignError(check.error || '代号长度需为 2–16 个字符');
        return;
      }
      savePendingCallsign(check.value);
    } else {
      clearPendingCallsign();
    }
    setPreCallsignError('');
    if (!/^\d{6}$|^\d{8}$/.test(otpCode.trim())) {
      onToast('请输入邮箱收到的 6 位或 8 位数字验证码');
      return;
    }

    setVerifying(true);
    const res = await verifyEmailOtp(trimmedEmail, otpCode);
    setVerifying(false);
    if (res.ok) {
      saveLastLoginEmail(trimmedEmail);
      setOtpCode('');
      setOtpSent(false);
      setSentEmail('');
      setCountdown(0);
      onToast('验证成功！正在无感合并并同步本地档案...');
    } else {
      onToast(res.error || '验证码错误或已过期，请重试');
    }
  };

  const handleDeleteCloud = async () => {
    if (!authState.user || deletingCloud) return;
    setDeletingCloud(true);
    const res = await deleteCloudArchive(authState.user.id);
    setDeletingCloud(false);
    setConfirmDeleteCloud(false);
    if (res.ok) {
      onToast('云端档案已彻底清空（当前浏览器本地数据保留）');
    } else {
      onToast(res.error || '清空云端档案失败');
    }
  };

  const handleSaveCallsign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authState.user || savingCallsign) return;
    const check = validateCallsign(callsignInput);
    if (!check.ok) {
      setCallsignError(check.error || '昵称长度需为 2–16 个字符');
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
      onToast('昵称已保存，顶栏与周榜已同步');
    } else {
      setCallsignError(res.error || '保存昵称失败，请稍后重试');
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="云端账号同步"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel narrow">
        <div className="modal-head">
          <div className="modal-title">云端账号同步（可选）</div>
          <button type="button" className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-body sync-modal-body">
          {authState.user ? (
            <>
              {claimBanner && (
                <div className="clinical-status-box eligible" style={{ marginBottom: 4 }}>
                  {claimBanner}
                </div>
              )}

              {!claimBanner && leaderboardProfileLoaded && !leaderboardProfile?.callsign && (
                <div
                  style={{
                    padding: '9px 12px',
                    border: '1px solid var(--line-hair)',
                    background: 'var(--bg-paper)',
                    fontSize: 12,
                    color: 'var(--ink-secondary)'
                  }}
                >
                  当前显示为「匿名诊友」，设置 2–16 字昵称后将同步展示于顶栏与周度稳健榜。
                </div>
              )}

              <div
                style={{
                  padding: '12px 14px',
                  border: '1px solid var(--line-hair)',
                  background: 'var(--bg-surface)',
                  fontSize: 13
                }}
              >
                <div>
                  当前昵称：<strong>{leaderboardProfile?.callsign || '匿名诊友'}</strong>
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 4 }}>
                  登录邮箱：<span className="tabular-nums">{maskEmail(authState.user.email)}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 4 }}>
                  {lastSyncedAt
                    ? `最近同步：${new Date(lastSyncedAt).toLocaleTimeString()}`
                    : '登录时已自动将本地档案与云端无感合并'}
                </div>
              </div>

              <form className="inline-callsign-box" onSubmit={handleSaveCallsign}>
                <label className="field-label" htmlFor="sync-callsign-input">
                  昵称设置（2–16 字 · 全站通用）
                </label>
                <div className="inline-callsign-row">
                  <input
                    id="sync-callsign-input"
                    type="text"
                    maxLength={16}
                    className="field-input"
                    placeholder="输入昵称（2–16 字）"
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
                    {savingCallsign ? '保存中...' : '保存昵称'}
                  </button>
                </div>
                {callsignError && (
                  <div style={{ fontSize: 12, color: 'var(--vermilion)' }}>{callsignError}</div>
                )}
              </form>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-mag"
                    onClick={async () => {
                      await signOutCloud();
                      onToast('已退出云端同步（本地数据保留）');
                      onClose();
                    }}
                  >
                    退出登录
                  </button>
                  <button
                    type="button"
                    className="btn-mag danger"
                    onClick={() => setConfirmDeleteCloud(true)}
                  >
                    一键清空云端档案
                  </button>
                </div>
                <button
                  type="button"
                  className="btn-mag primary"
                  disabled={syncing}
                  onClick={onManualSync}
                >
                  {syncing ? '同步中...' : '立即同步档案'}
                </button>
              </div>

              {confirmDeleteCloud && (
                <div
                  style={{
                    padding: '12px 14px',
                    border: '1px solid var(--vermilion)',
                    background: 'var(--vermilion-soft)',
                    fontSize: 12.5,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10
                  }}
                >
                  <div>
                    确认彻底删除云端档案？删除后无法恢复（当前浏览器本地数据仍完整保留）。
                  </div>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn-mag"
                      style={{ height: 30, padding: '0 12px', fontSize: 12 }}
                      onClick={() => setConfirmDeleteCloud(false)}
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      className="btn-mag danger"
                      style={{ height: 30, padding: '0 12px', fontSize: 12 }}
                      disabled={deletingCloud}
                      onClick={() => void handleDeleteCloud()}
                    >
                      {deletingCloud ? '删除中...' : '确认彻底删除'}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {loginContext === 'claim' && claimContext ? (
                <div className="sync-context-card claim">
                  <div className="sync-context-top">
                    <span className="sync-context-eyebrow">60S 压测成绩认领</span>
                    <span className="sync-countdown-pill tabular-nums">
                      {remainingLabel
                        ? `认领凭证剩余 ${remainingLabel} 有效`
                        : '认领凭证已过期'}
                    </span>
                  </div>
                  <div className="sync-context-main tabular-nums">
                    {claimContext.wpm.toFixed(1)} WPM · {claimContext.accuracy.toFixed(2)}% ·{' '}
                    {claimContext.predictedRank !== null
                      ? `预估本周第 ${claimContext.predictedRank} 名`
                      : '已达本周入榜门槛'}
                  </div>
                </div>
              ) : loginContext === 'backup' && backupContext ? (
                <div className="sync-context-card backup">
                  <div className="sync-context-main tabular-nums">
                    待同步档案：{backupContext.sessionCount} 轮诊断 · {backupContext.wrongCharCount} 个高频错字
                    {backupContext.slowKeyCount > 0
                      ? ` · ${backupContext.slowKeyCount} 个慢键`
                      : ''}
                  </div>
                  <div className="sync-context-sub">
                    登录即可云端锁定，清理浏览器缓存不丢失
                  </div>
                </div>
              ) : (
                <div className="sync-context-card default">
                  <div className="sync-benefit-list">
                    <div className="sync-benefit-row">
                      <span className="sync-benefit-idx tabular-nums">01</span>
                      <span>写入 60s 周度稳健榜（≥ 90% 入榜）</span>
                    </div>
                    <div className="sync-benefit-row">
                      <span className="sync-benefit-idx tabular-nums">02</span>
                      <span>跨设备同步 AI 诊断病历与慢键档案</span>
                    </div>
                    <div className="sync-benefit-row">
                      <span className="sync-benefit-idx tabular-nums">03</span>
                      <span>保留专属靶向特训长期记忆</span>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="field-label" htmlFor="sync-email-input">
                  第一步：输入常用邮箱获取验证码
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    ref={emailInputRef}
                    id="sync-email-input"
                    type="email"
                    autoComplete="email"
                    className="field-input"
                    placeholder="支持 QQ / 163 / 126 等常用邮箱"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <button
                    type="button"
                    className={`btn-mag ${
                      !authState.configured || countdown > 0 ? 'btn-disabled-soft' : ''
                    }`}
                    style={{ whiteSpace: 'nowrap' }}
                    disabled={sending || countdown > 0}
                    onClick={() => void handleSendOtp()}
                  >
                    {sending
                      ? '发送中...'
                      : countdown > 0
                        ? `${countdown}s 后重发`
                        : '发送验证码'}
                  </button>
                </div>
                <div className="email-suffix-row" aria-label="常用邮箱后缀快捷补全">
                  {EMAIL_SUFFIX_OPTIONS.map((suffix) => (
                    <button
                      key={suffix}
                      type="button"
                      className="email-suffix-chip"
                      onClick={() => handleSelectEmailSuffix(suffix)}
                    >
                      {suffix}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="sync-otp-input">
                  第二步：输入邮箱数字验证码
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="sync-otp-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    className="field-input sync-otp-input"
                    placeholder="6 位或 8 位数字验证码"
                    value={otpCode}
                    onChange={(e) =>
                      setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 8))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleVerifyOtp();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className={`btn-mag primary ${
                      !authState.configured ? 'btn-disabled-soft' : ''
                    }`}
                    style={{ whiteSpace: 'nowrap' }}
                    disabled={verifying}
                    onClick={() => void handleVerifyOtp()}
                  >
                    {verifying ? '验证中...' : '验证并同步'}
                  </button>
                </div>
                {otpSent && sentEmail && (
                  <div className="sync-sent-note">
                    验证码已发送至 {sentEmail}，若 1 分钟内未收到请检查垃圾箱或广告邮件
                  </div>
                )}
              </div>

              <div>
                <label className="field-label" htmlFor="sync-pre-callsign-input">
                  榜单展示代号（选填 · 2–16 字，留空则登录后再设）
                </label>
                <input
                  id="sync-pre-callsign-input"
                  type="text"
                  maxLength={16}
                  className="field-input"
                  placeholder="例如：墨影双拼（留空跳过）"
                  value={preCallsign}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setPreCallsign(nextVal);
                    if (preCallsignError) setPreCallsignError('');
                    if (nextVal.trim()) {
                      savePendingCallsign(nextVal);
                    } else {
                      clearPendingCallsign();
                    }
                  }}
                />
                {preCallsignError && (
                  <div style={{ fontSize: 12, color: 'var(--vermilion)', marginTop: 4 }}>
                    {preCallsignError}
                  </div>
                )}
              </div>

              {!authState.configured && (
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                  {PREVIEW_MODE_NOTICE}
                </div>
              )}

              <div className="sync-reassure-line">
                仅需邮箱验证码 · 免设密码 · 榜单仅展示自定义代号，不公开邮箱
              </div>
            </>
          )}

          {/* 极简 3 行《隐私承诺》 */}
          <div
            style={{
              padding: '10px 12px',
              border: '1px solid var(--line-hair)',
              background: 'var(--bg-surface)',
              fontSize: 11.5,
              color: 'var(--ink-secondary)',
              lineHeight: 1.65
            }}
          >
            <div style={{ fontWeight: 700, color: 'var(--ink-primary)', marginBottom: 2 }}>
              隐私承诺
            </div>
            <div>① 仅同步双拼诊断与错字档案，不收集手机号等敏感信息；</div>
            <div>② 个人 AI Key 仅存本地浏览器，永不上传云端；</div>
            <div>③ 随时可一键导出 JSON 或彻底删除云端数据。</div>
          </div>

          <div
            style={{
              borderTop: '1px solid var(--line-hair)',
              paddingTop: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10
            }}
          >
            <div className="field-label" style={{ marginBottom: 0 }}>
              本地档案备份（JSON）
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              所有 7 维诊断、14 天趋势与错字记忆均保存在当前浏览器 IndexedDB 中，可随时导出备份或跨浏览器恢复。
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn-mag" onClick={onExportJson}>
                导出 JSON 备份
              </button>
              <button
                type="button"
                className="btn-mag"
                onClick={() => fileRef.current?.click()}
              >
                导入恢复备份
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = (ev) => {
                    if (typeof ev.target?.result === 'string') {
                      onImportJson(ev.target.result);
                    }
                  };
                  reader.readAsText(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
