import React, { useRef } from 'react';
import { getTodayStr } from '../core/memory/db';
import { getDueReviewChars, getMasteredChars } from '../core/memory/srs';
import type { UserArchive } from '../core/memory/types';
import { CloudBackupNudge } from './CloudBackupNudge';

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
  const dueItems = getDueReviewChars(archive.charMemory, now, 16);
  const dueCount = dueItems.filter((d) => d.isDue).length;
  const masteredItems = getMasteredChars(archive.charMemory, 16);

  const bars: Array<{ key: string; label: string; title: string; height: number; empty: boolean }> = [];
  const baseDate = new Date();
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(baseDate);
    dt.setDate(baseDate.getDate() - i);
    const key = getTodayStr(dt);
    const rec = archive.dailyHistory[key];
    const label = `${dt.getMonth() + 1}/${dt.getDate()}`;
    if (rec && rec.correct + rec.wrong > 0) {
      const acc = Math.round((rec.correct / (rec.correct + rec.wrong)) * 100);
      bars.push({
        key,
        label,
        title: `${key} · 准确率 ${acc}% · 练字 ${rec.chars}`,
        height: Math.max(12, Math.round((acc / 100) * 76)),
        empty: false
      });
    } else {
      bars.push({
        key,
        label,
        title: `${key} · 未训练`,
        height: 3,
        empty: true
      });
    }
  }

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
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        <div className="modal-body">
          <CloudBackupNudge
            isSignedIn={isSignedIn}
            archive={archive}
            onOpenSync={onOpenSync}
          />

          <div className="stat-row">
            <div className="stat-box">
              <div className="stat-label">累计训练天数</div>
              <div className="stat-val">{days.length}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">完成篇数</div>
              <div className="stat-val">{totalSessions}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">累计打字量</div>
              <div className="stat-val">{totalChars}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">SRS 待复习</div>
              <div className="stat-val" style={{ color: 'var(--vermilion)' }}>
                {dueCount}
              </div>
            </div>
          </div>

          <div>
            <div className="field-label">近 14 天准确率趋势</div>
            <div className="chart-14d">
              {bars.map((b) => (
                <div key={b.key} className="chart-col" title={b.title}>
                  <div
                    className={`chart-bar ${b.empty ? 'empty' : ''}`}
                    style={{ height: `${b.height}px` }}
                  />
                  <span className="chart-day">{b.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="field-label">
              艾宾浩斯复习队列与顽固错字（按 1→3→7→14 天间隔巩固）
            </div>
            <div className="chip-wrap">
              {dueItems.length > 0 ? (
                dueItems.map(({ char, entry, isDue }) => (
                  <span
                    key={char}
                    className={`word-chip ${isDue ? 'stubborn' : ''}`}
                  >
                    {char}{' '}
                    <small>
                      {entry.lastPy} [{entry.lastCode.toUpperCase()}] · 错
                      {entry.err}次{isDue ? ' · 待复习' : ''}
                    </small>
                  </span>
                ))
              ) : (
                <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                  暂无顽固错字，继续保持！
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="field-label">已攻克错字勋章</div>
            <div className="chip-wrap">
              {masteredItems.length > 0 ? (
                masteredItems.map(({ char, entry }) => (
                  <span key={char} className="word-chip mastered">
                    ✓ {char} <small>{entry.lastPy}</small>
                  </span>
                ))
              ) : (
                <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                  将顽固错字跨天间隔巩固至第 3 阶段即可点亮勋章。
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="field-label">AI 教练长期备忘录</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {archive.aiMemos.length > 0 ? (
                archive.aiMemos.slice(0, 5).map((m, idx) => (
                  <div
                    key={`${m.date}-${idx}`}
                    style={{
                      padding: '10px 12px',
                      border: '1px solid var(--line-hair)',
                      background: 'var(--bg-paper)',
                      fontSize: 12.5
                    }}
                  >
                    <strong>{m.date}</strong> · {m.text}
                  </div>
                ))
              ) : (
                <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                  使用「✨ 靶向特训」后，教练的复盘备忘会自动沉淀在这里。
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="modal-foot">
          <button type="button" className="btn-mag" onClick={onExportBackup}>
            导出 JSON 备份
          </button>
          <button
            type="button"
            className="btn-mag"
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
          <button type="button" className="btn-mag primary" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};
