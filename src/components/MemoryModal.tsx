import React, { useRef } from 'react';
import { buildLocal14DayTrend } from '../core/memory/db';
import { getDueReviewChars, getMasteredChars } from '../core/memory/srs';
import type { UserArchive } from '../core/memory/types';
import { CloudBackupNudge } from './CloudBackupNudge';
import { ModalCloseButton } from './ModalCloseButton';

interface MemoryModalProps {
  open: boolean;
  archive: UserArchive;
  isSignedIn: boolean;
  onClose: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonStr: string) => void;
  onOpenSync: () => void;
}

export const MemoryModal: React.FC<MemoryModalProps> = ({
  open,
  archive,
  isSignedIn,
  onClose,
  onExportBackup,
  onImportBackup,
  onOpenSync
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const days = Object.keys(archive.dailyHistory).sort();
  const totalSessions = days.reduce(
    (s, d) => s + (archive.dailyHistory[d]?.sessions || 0),
    0
  );
  const totalChars = days.reduce(
    (s, d) => s + (archive.dailyHistory[d]?.chars || 0),
    0
  );

  const now = Date.now();
  const totalWrongChars = Object.values(archive.charMemory).filter(
    (m) => m.err >= 1
  ).length;
  const dueItems = getDueReviewChars(archive.charMemory, now, 16);
  const dueCount = dueItems.filter((d) => d.isDue).length;
  const masteredItems = getMasteredChars(archive.charMemory, 16);

  const { bars, activeDays } = buildLocal14DayTrend(archive.dailyHistory);
  const activeBars = bars.filter((b) => b.acc !== null);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="长期记忆与成长档案"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-head">
          <div className="modal-title">长期记忆与成长档案</div>
          <ModalCloseButton onClick={onClose} />
        </div>

        <div className="modal-body modal-body-compact">
          <CloudBackupNudge
            isSignedIn={isSignedIn}
            archive={archive}
            onOpenSync={onOpenSync}
          />

          <div className="stat-row stat-row-compact">
            <div className="stat-box">
              <div className="stat-label">累计训练天数</div>
              <div className="stat-val tabular-nums">{days.length}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">完成篇数</div>
              <div className="stat-val tabular-nums">{totalSessions}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">累计打字量</div>
              <div className="stat-val tabular-nums">{totalChars}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">SRS 待复习</div>
              <div
                className="stat-val tabular-nums"
                style={{
                  color:
                    dueCount > 0
                      ? 'var(--vermilion)'
                      : totalChars > 0
                        ? 'var(--pine)'
                        : 'var(--ink-secondary)'
                }}
              >
                {dueCount}
              </div>
            </div>
          </div>

          <section>
            <div className="field-label">近 14 天准确率趋势</div>
            {activeDays < 3 ? (
              <div className="trend-cold-strip">
                <div className="trend-cold-pills tabular-nums">
                  {activeBars.length > 0 ? (
                    activeBars.map((b) => (
                      <span key={b.key} className="trend-cold-pill">
                        <strong>{b.isToday ? '今日' : b.label}</strong> · {b.acc}%（{b.chars} 字）
                      </span>
                    ))
                  ) : (
                    <span className="trend-cold-empty">尚无训练记录</span>
                  )}
                </div>
                <span className="trend-cold-note">
                  累计满 3 个训练日后解锁 14 天准确率柱状趋势图
                </span>
              </div>
            ) : (
              <div className="chart-14d-wrap">
                <div className="chart-ref-line" aria-hidden="true">
                  <span className="chart-ref-label tabular-nums">95%</span>
                </div>
                <div className="chart-14d">
                  {bars.map((b) => {
                    const heightPx =
                      b.acc !== null ? Math.max(12, Math.round((b.acc / 100) * 76)) : 3;
                    return (
                      <div key={b.key} className="chart-col" title={b.title}>
                        {b.acc !== null && (
                          <span className="chart-val tabular-nums">{b.acc}%</span>
                        )}
                        <div
                          className={`chart-bar ${b.acc === null ? 'empty' : ''}`}
                          style={{ height: `${heightPx}px` }}
                        />
                        <span
                          className={`chart-day tabular-nums ${
                            b.isToday ? 'today' : ''
                          }`}
                        >
                          {b.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <section>
            <div className="field-label tabular-nums">
              历史错字与复习队列（累计 {totalWrongChars} 字 · 1→3→7→14 天间隔巩固）
            </div>
            <div className="mem-scope-note">
              累计记录所有曾错汉字（含中途重练/换篇前的记录），仅错 ≥2 次显示次数角标。
            </div>
            {dueItems.length > 0 ? (
              <div className="chip-wrap">
                {dueItems.map(({ char, entry, isDue }) => (
                  <span
                    key={char}
                    className={`mem-word-chip ${isDue ? 'is-due' : ''}`}
                  >
                    <span className="mem-chip-han">{char}</span>
                    <span className="mem-chip-meta">
                      {entry.lastPy} · {(entry.lastCode || '--').toUpperCase()}
                    </span>
                    {entry.err >= 2 && (
                      <span className="mem-chip-count tabular-nums">
                        ×{entry.err}
                      </span>
                    )}
                    {isDue && <span className="mem-chip-due-dot" title="今日待复习" />}
                  </span>
                ))}
              </div>
            ) : (
              <div className="mem-inline-empty">
                历史错字队列 · 暂无待复习错字，继续保持！
              </div>
            )}
          </section>

          {masteredItems.length > 0 ? (
            <section>
              <div className="field-label tabular-nums">
                已攻克错字勋章（{masteredItems.length}）
              </div>
              <div className="chip-wrap">
                {masteredItems.map(({ char, entry }) => (
                  <span key={char} className="word-chip mastered">
                    ✓ {char} <small>{entry.lastPy}</small>
                  </span>
                ))}
              </div>
            </section>
          ) : (
            <div className="mem-inline-empty">
              已攻克错字勋章 · 暂无（历史错字跨天间隔巩固至第 3 阶段自动点亮）
            </div>
          )}

          {archive.aiMemos.length > 0 ? (
            <section>
              <div className="field-label">AI 教练长期备忘录</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {archive.aiMemos.slice(0, 5).map((m, idx) => (
                  <div key={`${m.date}-${idx}`} className="mem-memo-row">
                    <strong>{m.date}</strong> · {m.text}
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <div className="mem-inline-empty">
              AI 教练长期备忘录 · 暂无（使用「✨ 靶向特训」后自动沉淀复盘）
            </div>
          )}
        </div>

        <div className="modal-foot modal-foot-split">
          <div className="modal-foot-left">
            <button type="button" className="foot-aux-link" onClick={onExportBackup}>
              导出 JSON 备份
            </button>
            <button
              type="button"
              className="foot-aux-link"
              onClick={() => fileRef.current?.click()}
            >
              导入恢复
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
                    onImportBackup(ev.target.result);
                  }
                };
                reader.readAsText(file);
                e.target.value = '';
              }}
            />
          </div>
          <span className="mem-foot-note">数据实时保存在本地浏览器</span>
        </div>
      </div>
    </div>
  );
};
