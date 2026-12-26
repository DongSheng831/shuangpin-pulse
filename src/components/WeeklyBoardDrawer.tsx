import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BOARD_MIN_ACCURACY,
  fetchWeeklySteadinessBoard,
  formatIssueLabel,
  getBoardSchemeBadgeLabel,
  getCurrentShanghaiWeekKey,
  updateShowOnBoard,
  upsertLeaderboardCallsign,
  validateCallsign,
  type LeaderboardProfile,
  type WeeklyBoardEntry,
  type WeeklyBoardTabId
} from '../core/leaderboard/clinicalService';
import { listSchemes } from '../core/schemes/registry';
import type { BuiltInSchemeId, SchemeId } from '../core/schemes/types';
import { ModalCloseButton } from './ModalCloseButton';

interface WeeklyBoardDrawerProps {
  open: boolean;
  currentSchemeId: SchemeId;
  isSignedIn: boolean;
  userId: string | null;
  supabaseConfigured: boolean;
  profile: LeaderboardProfile | null;
  profileLoaded: boolean;
  onProfileChange: (profile: LeaderboardProfile) => void;
  onStartClinical: () => void;
  onOpenSync: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
  refreshNonce?: number;
}

function formatBoardTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${min}`;
}

export const WeeklyBoardDrawer: React.FC<WeeklyBoardDrawerProps> = ({
  open,
  currentSchemeId,
  isSignedIn,
  userId,
  supabaseConfigured,
  profile,
  profileLoaded,
  onProfileChange,
  onStartClinical,
  onOpenSync,
  onClose,
  onToast,
  refreshNonce = 0
}) => {
  const schemes = listSchemes();
  const defaultSecondaryScheme: BuiltInSchemeId = schemes.some(
    (s) => s.id === currentSchemeId
  )
    ? (currentSchemeId as BuiltInSchemeId)
    : (schemes[0]?.id as BuiltInSchemeId) || 'zrm';

  const [primaryTab, setPrimaryTab] = useState<'all' | 'by_scheme'>('all');
  const [secondaryScheme, setSecondaryScheme] = useState<BuiltInSchemeId>(
    defaultSecondaryScheme
  );
  const [entries, setEntries] = useState<WeeklyBoardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [togglingVisibility, setTogglingVisibility] = useState(false);
  const [callsignInput, setCallsignInput] = useState('');
  const [savingCallsign, setSavingCallsign] = useState(false);
  const requestSeqRef = useRef(0);

  const activeBoardTab: WeeklyBoardTabId =
    primaryTab === 'all' ? 'all' : secondaryScheme;

  const weekKey = getCurrentShanghaiWeekKey();
  const issueLabel = formatIssueLabel(weekKey, activeBoardTab);

  useEffect(() => {
    if (open) {
      setPrimaryTab('all');
      setSecondaryScheme(defaultSecondaryScheme);
    }
  }, [open, defaultSecondaryScheme]);

  const loadBoard = useCallback(
    async (forceRefresh = false) => {
      if (!open) return;
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setLoadError(null);
      const res = await fetchWeeklySteadinessBoard(activeBoardTab, weekKey, {
        forceRefresh
      });
      if (seq !== requestSeqRef.current) return;
      setLoading(false);
      if (!res.configured) {
        setEntries([]);
        setLoadError('当前站点尚未配置 Supabase 云端服务，无法拉取周度榜单');
        return;
      }
      if (!res.ok) {
        setEntries([]);
        setLoadError(res.error || '读取榜单失败，请稍后重试');
        return;
      }
      setEntries(res.entries);
    },
    [open, activeBoardTab, weekKey]
  );

  useEffect(() => {
    void loadBoard(refreshNonce > 0);
    return () => {
      requestSeqRef.current += 1;
    };
  }, [loadBoard, refreshNonce]);

  if (!open) return null;

  const handleToggleHide = async (hideOnBoard: boolean) => {
    if (!userId || !profile || togglingVisibility) return;
    const nextShowOnBoard = !hideOnBoard;
    setTogglingVisibility(true);
    const res = await updateShowOnBoard(userId, nextShowOnBoard);
    setTogglingVisibility(false);
    if (res.ok) {
      onProfileChange({
        ...profile,
        show_on_board: nextShowOnBoard,
        updated_at: new Date().toISOString()
      });
      onToast(nextShowOnBoard ? '已恢复在周度稳健榜展示你的记录' : '已隐藏你的上榜记录');
      void loadBoard(true);
    } else {
      onToast(res.error || '更新可见性失败');
    }
  };

  const handleSaveCallsign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || savingCallsign) return;
    const check = validateCallsign(callsignInput);
    if (!check.ok) {
      onToast(check.error || '代号长度需为 2–16 个字符');
      return;
    }
    setSavingCallsign(true);
    const res = await upsertLeaderboardCallsign({
      userId,
      callsign: check.value,
      schemeId: activeBoardTab === 'all' ? currentSchemeId : activeBoardTab,
      showOnBoard: true
    });
    setSavingCallsign(false);
    if (res.ok && res.profile) {
      setCallsignInput('');
      onProfileChange(res.profile);
      onToast(`榜单代号「${res.profile.callsign}」已保存`);
      void loadBoard(true);
    } else {
      onToast(res.error || '保存代号失败');
    }
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Weekly Index 周度稳健榜"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="drawer-panel">
        <div className="drawer-head">
          <div>
            <div className="board-issue-eyebrow">{issueLabel}</div>
            <div className="modal-title">Weekly Index · 周度稳健榜</div>
            <div className="board-sub-caption">
              仅收录当周 60 秒临床压测准确率 ≥ {BOARD_MIN_ACCURACY.toFixed(2)}% 的最佳有效成绩（TOP 50）
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn-mag"
              style={{ height: 30, padding: '0 10px', fontSize: 12 }}
              disabled={loading}
              onClick={() => void loadBoard(true)}
            >
              {loading ? '刷新中' : '刷新'}
            </button>
            <ModalCloseButton onClick={onClose} />
          </div>
        </div>

        <div className="board-scheme-tabs" role="tablist" aria-label="榜单范围切换">
          <button
            type="button"
            role="tab"
            aria-selected={primaryTab === 'all'}
            className={`board-scheme-tab ${primaryTab === 'all' ? 'active' : ''}`}
            style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            onClick={() => {
              if (primaryTab !== 'all') {
                setEntries([]);
                setLoadError(null);
                setLoading(true);
                setPrimaryTab('all');
              }
            }}
          >
            总榜
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={primaryTab === 'by_scheme'}
            className={`board-scheme-tab ${primaryTab === 'by_scheme' ? 'active' : ''}`}
            style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            onClick={() => {
              if (primaryTab !== 'by_scheme') {
                setEntries([]);
                setLoadError(null);
                setLoading(true);
                setPrimaryTab('by_scheme');
              }
            }}
          >
            分方案
          </button>
        </div>

        {primaryTab === 'by_scheme' && (
          <div
            role="tablist"
            aria-label="按双拼方案筛选"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 18px',
              borderBottom: '1px solid var(--border)',
              background: 'var(--surface-muted)',
              overflowX: 'auto',
              flexWrap: 'nowrap',
              scrollbarWidth: 'none'
            }}
          >
            {schemes.map((s) => {
              const isSelected = secondaryScheme === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    if (s.id !== secondaryScheme) {
                      setEntries([]);
                      setLoadError(null);
                      setLoading(true);
                      setSecondaryScheme(s.id as BuiltInSchemeId);
                    }
                  }}
                  style={{
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    height: 28,
                    padding: '0 12px',
                    borderRadius: 999,
                    fontSize: 12.5,
                    fontWeight: isSelected ? 600 : 500,
                    border: isSelected
                      ? '1px solid var(--accent)'
                      : '1px solid var(--border)',
                    background: isSelected
                      ? 'color-mix(in srgb, var(--accent) 12%, var(--surface))'
                      : 'var(--surface)',
                    color: isSelected ? 'var(--accent)' : 'var(--text-muted)',
                    cursor: 'pointer',
                    transition: 'background 0.15s ease, color 0.15s ease, border-color 0.15s ease'
                  }}
                >
                  {s.shortName}
                </button>
              );
            })}
          </div>
        )}

        <div className="board-privacy-bar">
          {isSignedIn && userId ? (
            profile ? (
              <>
                <span className="board-privacy-identity">
                  当前代号：<strong>{profile.callsign}</strong>
                </span>
                <label className="editorial-switch-label">
                  <span>隐藏我的上榜记录</span>
                  <input
                    type="checkbox"
                    className="editorial-switch-input"
                    checked={!profile.show_on_board}
                    disabled={togglingVisibility}
                    onChange={(e) => void handleToggleHide(e.target.checked)}
                  />
                  <span className="editorial-switch-track" aria-hidden="true">
                    <span className="editorial-switch-thumb" />
                  </span>
                </label>
              </>
            ) : profileLoaded ? (
              <form className="board-inline-callsign" onSubmit={handleSaveCallsign}>
                <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                  尚未设置榜单代号：
                </span>
                <input
                  type="text"
                  maxLength={16}
                  className="field-input"
                  style={{ height: 28, padding: '0 8px', width: 150, fontSize: 12 }}
                  placeholder="2–16 字代号"
                  value={callsignInput}
                  onChange={(e) => setCallsignInput(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn-mag primary"
                  style={{ height: 28, padding: '0 10px', fontSize: 12 }}
                  disabled={savingCallsign}
                >
                  {savingCallsign ? '保存中' : '保存'}
                </button>
              </form>
            ) : (
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                正在读取榜单档案...
              </span>
            )
          ) : (
            <>
              <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                游客可自由浏览榜单 · 登录后完成 60 秒压测即可入榜
              </span>
              {supabaseConfigured && (
                <button type="button" className="link-subtle" onClick={onOpenSync}>
                  登录同步
                </button>
              )}
            </>
          )}
        </div>

        <div className="drawer-body">
          {loading && entries.length === 0 ? (
            <div className="board-empty">正在载入本周稳健指数...</div>
          ) : loadError ? (
            <div className="board-empty">{loadError}</div>
          ) : entries.length === 0 ? (
            <div className="board-empty">
              <div>
                {primaryTab === 'all'
                  ? '本周暂无入榜记录'
                  : '本周该方案暂无入榜记录'}
              </div>
              <div className="board-empty-sub">
                完成 60 秒压测且准确率 ≥ {BOARD_MIN_ACCURACY.toFixed(2)}% 即可入榜
              </div>
            </div>
          ) : (
            <div className={`board-table-wrap ${loading ? 'is-loading' : ''}`}>
              <table className="board-table">
                <thead>
                  <tr>
                    <th style={{ width: 52 }}>NO.</th>
                    <th>CALLSIGN</th>
                    <th className="num-col">速度</th>
                    <th className="num-col">准确率</th>
                    <th className="num-col">时间</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((row) => {
                    const isMe = Boolean(profile?.callsign && row.callsign === profile.callsign);
                    return (
                      <tr
                        key={`${row.rank_no}-${row.callsign}-${row.submitted_at}`}
                        className={isMe ? 'is-me' : ''}
                      >
                        <td className="num-col rank-col">
                          {String(row.rank_no).padStart(2, '0')}
                        </td>
                        <td className="callsign-col">
                          <span>{row.callsign}</span>
                          <span className="board-scheme-badge">
                            {getBoardSchemeBadgeLabel(
                              row.scheme,
                              row.scheme_name ?? row.schemeName
                            )}
                          </span>
                          {isMe && <span className="me-mark">ME</span>}
                        </td>
                        <td className="num-col">{row.wpm.toFixed(1)}</td>
                        <td className="num-col">{row.accuracy.toFixed(2)}%</td>
                        <td className="num-col time-col">
                          {formatBoardTimestamp(row.submitted_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="drawer-foot">
          <button type="button" className="btn-mag primary" onClick={onStartClinical}>
            去打一轮 60 秒压测 →
          </button>
        </div>
      </aside>
    </div>
  );
};
