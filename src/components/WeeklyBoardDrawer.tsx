import React, { useCallback, useEffect, useState } from 'react';
import {
  BOARD_MIN_ACCURACY,
  fetchWeeklySteadinessBoard,
  formatIssueLabel,
  getCurrentShanghaiWeekKey,
  updateShowOnBoard,
  upsertLeaderboardCallsign,
  validateCallsign,
  type LeaderboardProfile,
  type WeeklyBoardEntry
} from '../core/leaderboard/clinicalService';
import { listSchemes } from '../core/schemes/registry';
import type { SchemeId } from '../core/schemes/types';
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
  const [selectedSchemeId, setSelectedSchemeId] = useState<SchemeId>(currentSchemeId);
  const [entries, setEntries] = useState<WeeklyBoardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [togglingVisibility, setTogglingVisibility] = useState(false);
  const [callsignInput, setCallsignInput] = useState('');
  const [savingCallsign, setSavingCallsign] = useState(false);

  const weekKey = getCurrentShanghaiWeekKey();
  const issueLabel = formatIssueLabel(weekKey, selectedSchemeId);

  useEffect(() => {
    if (open) {
      setSelectedSchemeId(currentSchemeId);
    }
  }, [open, currentSchemeId]);

  const loadBoard = useCallback(
    async (forceRefresh = false) => {
      if (!open) return;
      setLoading(true);
      setLoadError(null);
      const res = await fetchWeeklySteadinessBoard(selectedSchemeId, weekKey, {
        forceRefresh
      });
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
    [open, selectedSchemeId, weekKey]
  );

  useEffect(() => {
    void loadBoard(refreshNonce > 0);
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
      schemeId: selectedSchemeId,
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
              onClick={() => void loadBoard()}
            >
              {loading ? '刷新中' : '刷新'}
            </button>
            <ModalCloseButton onClick={onClose} />
          </div>
        </div>

        <div className="board-scheme-tabs" role="tablist" aria-label="按双拼方案筛选">
          {schemes.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={selectedSchemeId === s.id}
              className={`board-scheme-tab ${selectedSchemeId === s.id ? 'active' : ''}`}
              onClick={() => {
                if (s.id !== selectedSchemeId) {
                  setEntries([]);
                  setLoadError(null);
                  setLoading(true);
                  setSelectedSchemeId(s.id);
                }
              }}
            >
              {s.shortName}
            </button>
          ))}
        </div>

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
              <div>本周该方案暂无入榜记录</div>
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
