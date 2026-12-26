import React, { useEffect, useState } from 'react';
import type { CampCategory } from '../core/corpus/presets';
import type { DiagDimensionKey } from '../core/diagnosis/diagnoser';
import {
  buildDiagnosisReportModel,
  type DiagDimensionItem,
  type ParsedExampleChip
} from '../core/diagnosis/reportModel';
import type { RoundReportSnapshot } from '../core/export/roundReportSnapshot';
import type { UserArchive } from '../core/memory/types';
import type { ShuangpinScheme } from '../core/schemes/types';
import { CloudBackupNudge } from './CloudBackupNudge';
import { ModalCloseButton } from './ModalCloseButton';

interface ProfileModalProps {
  open: boolean;
  archive: UserArchive;
  scheme: ShuangpinScheme;
  snapshot: RoundReportSnapshot;
  isSignedIn: boolean;
  onClose: () => void;
  onJumpCamp: (cat: CampCategory) => void;
  onResetProfile: () => void;
  onGoAi: () => void;
  onExportImage: () => void;
  onOpenSync: () => void;
}

const ExamplePills: React.FC<{ items: ParsedExampleChip[] }> = ({ items }) => (
  <div className="diag-examples-row">
    {items.map((ex, idx) => (
      <span key={`${ex.raw}-${idx}`} className="diag-example-pill">
        <span className="diag-ex-char">{ex.char}</span>
        {ex.detail && <span className="diag-ex-detail">{ex.detail}</span>}
      </span>
    ))}
  </div>
);

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  archive,
  scheme,
  snapshot,
  isSignedIn,
  onClose,
  onJumpCamp,
  onResetProfile,
  onGoAi,
  onExportImage,
  onOpenSync
}) => {
  const [expandedDims, setExpandedDims] = useState<Set<DiagDimensionKey>>(() => new Set());
  const [showAllHeavyGroups, setShowAllHeavyGroups] = useState<Set<string>>(() => new Set());
  const [showEmptySpecs, setShowEmptySpecs] = useState(false);
  const [showHealthySpecs, setShowHealthySpecs] = useState<Set<string>>(() => new Set());
  const [familiesExpanded, setFamiliesExpanded] = useState<boolean | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) {
      setExpandedDims(new Set());
      setShowAllHeavyGroups(new Set());
      setShowEmptySpecs(false);
      setShowHealthySpecs(new Set());
      setFamiliesExpanded(null);
      setConfirmReset(false);
    }
  }, [open]);

  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(false), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  if (!open) return null;

  const model = buildDiagnosisReportModel(archive, scheme);
  const { checkup } = snapshot;
  const isFamiliesOpen =
    familiesExpanded !== null
      ? familiesExpanded
      : model.density === 'light' && model.phoneticFamilies.length <= 2;

  const toggleDimDetail = (key: DiagDimensionKey) => {
    setExpandedDims((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleGroupAll = (groupKey: string) => {
    setShowAllHeavyGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  };

  const toggleHealthyGroup = (groupKey: string) => {
    setShowHealthySpecs((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  };

  const renderDimensionRow = (item: DiagDimensionItem) => {
    const isExpanded = expandedDims.has(item.key);
    const previewExamples = item.examples.slice(0, 3);
    const extraExamples = item.examples.slice(3);

    return (
      <div key={item.key} className="diag-row-card">
        <div className="diag-row-main">
          <div className="diag-row-left">
            <span
              className={`diag-severity-dot ${item.severity}`}
              aria-hidden="true"
            />
            <span className="diag-row-name">{item.name}</span>
            <span className="diag-row-cat">{item.categoryShort}</span>
          </div>
          <div className="diag-row-right tabular-nums">
            <span className="diag-row-count">{item.count}</span>
            <span className="diag-row-unit">次 · {item.sharePct}%</span>
          </div>
        </div>

        <div className="diag-share-track" aria-hidden="true">
          <div
            className={`diag-share-fill ${item.severity}`}
            style={{ width: `${Math.max(4, item.sharePct)}%` }}
          />
        </div>

        <div className="diag-row-sub">
          <div className="diag-row-examples">
            {previewExamples.length > 0 && <ExamplePills items={previewExamples} />}
          </div>
          <div className="diag-row-actions">
            <button
              type="button"
              className="link-train"
              onClick={() => onJumpCamp(item.camp)}
            >
              {item.actionLabel} →
            </button>
            <button
              type="button"
              className="diag-expand-btn"
              aria-expanded={isExpanded}
              onClick={() => toggleDimDetail(item.key)}
            >
              {isExpanded ? '收起 ▴' : '说明 ▾'}
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="diag-detail-drawer">
            <div className="diag-detail-desc">{item.desc}</div>
            <div className="diag-detail-meta tabular-nums">
              近期活跃权重 {item.decayedWeight.toFixed(1)}（随时间与连续命中自动衰减）
            </div>
            {extraExamples.length > 0 && (
              <div className="diag-detail-more">
                <span className="diag-detail-more-label">更多近期错例：</span>
                <ExamplePills items={extraExamples} />
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="9 维病根深度诊断报告"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-head">
          <div className="modal-title">
            {model.totalDims} 维病根深度诊断报告 · {scheme.name}
          </div>
          <ModalCloseButton onClick={onClose} />
        </div>

        <div className="modal-body">
          <CloudBackupNudge
            isSignedIn={isSignedIn}
            archive={archive}
            onOpenSync={onOpenSync}
          />

          {/* 第一层：首屏一眼看懂（1 句结论 + Top 2 核心病根 + 1 个主行动按钮） */}
          <section className="diag-hero-card" aria-label="核心诊断摘要">
            <div className="profile-checkup-strip tabular-nums">
              <span>{checkup.scopeLabel}</span>
              <span>均速 {checkup.wpm} 字/分</span>
              <span>准确率 {checkup.accuracy}%</span>
              <span>
                错字 {checkup.errorCount} 次 / {checkup.rounds} 轮
              </span>
            </div>

            <p className="diag-verdict-text">{model.verdict}</p>

            <div className="checkup-prescription-line">
              <span className="checkup-prescription-label">主治处方</span>
              <span>{checkup.primaryPrescription}</span>
            </div>

            {model.totalErrors > 0 && (
              <>
                <div className="diag-bipolar-mini">
                  <div className="bipolar-track diag-track-slim">
                    <div
                      className="bipolar-phonetic"
                      style={{ width: `${model.phoneticPct}%` }}
                    />
                    <div
                      className="bipolar-motor"
                      style={{ width: `${model.motorPct}%` }}
                    />
                  </div>
                  <div className="diag-bipolar-legend tabular-nums">
                    <span className="diag-legend-item">
                      <i className="diag-severity-dot high" aria-hidden="true" />
                      语音混淆 {model.phoneticCount} 次 ({model.phoneticPct}%)
                    </span>
                    <span className="diag-legend-item">
                      <i className="diag-severity-dot medium" aria-hidden="true" />
                      键位与指法 {model.motorCount} 次 ({model.motorPct}%)
                    </span>
                  </div>
                </div>

                {model.topBottlenecks.length > 0 && (
                  <div className="diag-top-grid">
                    {model.topBottlenecks.map((item, idx) => (
                      <div key={item.key} className="diag-top-item">
                        <div className="diag-top-head">
                          <span className="diag-top-rank">
                            <i
                              className={`diag-severity-dot ${item.severity}`}
                              aria-hidden="true"
                            />
                            TOP {idx + 1} · {item.name}
                          </span>
                          <span className="diag-top-share tabular-nums">
                            占 {item.sharePct}%
                          </span>
                        </div>
                        <div className="diag-top-metric-row tabular-nums">
                          <span className="diag-metric-num">{item.count}</span>
                          <span className="diag-metric-unit">次失误</span>
                        </div>
                        {item.examples.length > 0 && (
                          <ExamplePills items={item.examples.slice(0, 3)} />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            <div className="diag-hero-actions">
              <button
                type="button"
                className="btn-mag primary"
                onClick={() => onJumpCamp(model.primaryAction.camp)}
              >
                {model.primaryAction.label}
              </button>
            </div>
          </section>

          {/* 第二层 & 第三层：按数据密度分层披露 */}
          {model.density === 'empty' ? (
            <section className="diag-empty-overview" aria-label="9 项监测维度状态">
              {model.groups.map((g) => (
                <div key={g.key} className="diag-healthy-bar">
                  <span className="diag-healthy-summary">
                    <span className="diag-check-mark" aria-hidden="true">
                      ✓
                    </span>
                    <strong>{g.title}</strong>
                    <span className="diag-group-scope">（{g.scopeLabel}）</span>
                    <span className="diag-healthy-status">全部达标</span>
                  </span>
                </div>
              ))}
              <div>
                <button
                  type="button"
                  className="diag-expand-btn"
                  aria-expanded={showEmptySpecs}
                  onClick={() => setShowEmptySpecs((v) => !v)}
                >
                  {showEmptySpecs ? '收起 9 项监测维度说明 ▴' : '查看 9 项监测维度说明 ▾'}
                </button>
              </div>
              {showEmptySpecs && (
                <div className="diag-spec-list">
                  {model.groups.map((g) => (
                    <div key={g.key} className="diag-spec-group">
                      <div className="diag-spec-group-title">
                        {g.title} · {g.scopeLabel}
                      </div>
                      {g.healthyItems.map((h) => (
                        <div key={h.key} className="diag-spec-row">
                          <span className="diag-spec-name">{h.name}</span>
                          <span className="diag-spec-desc">{h.desc}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <>
              {model.groups.map((group) => {
                const isGroupExpanded = showAllHeavyGroups.has(group.key);
                const visibleActive =
                  group.activeItems.length > 3 && !isGroupExpanded
                    ? group.activeItems.slice(0, 3)
                    : group.activeItems;
                const hiddenActiveCount = group.activeItems.length - visibleActive.length;
                const isHealthyExpanded = showHealthySpecs.has(group.key);

                return (
                  <section key={group.key} className="diag-group-block">
                    <div className="diag-group-head">
                      <div className="diag-group-title-wrap">
                        <h3 className="diag-group-title">{group.title}</h3>
                        <span className="diag-group-scope">{group.scopeLabel}</span>
                      </div>
                      <span className="diag-group-total tabular-nums">
                        {group.totalCount > 0 ? `累计 ${group.totalCount} 次` : '全部达标'}
                      </span>
                    </div>

                    {visibleActive.length > 0 && (
                      <div className="diag-row-list">
                        {visibleActive.map(renderDimensionRow)}
                      </div>
                    )}

                    {hiddenActiveCount > 0 && (
                      <button
                        type="button"
                        className="diag-expand-btn"
                        onClick={() => toggleGroupAll(group.key)}
                      >
                        展开其余 {hiddenActiveCount} 项低频记录 ▾
                      </button>
                    )}

                    {isGroupExpanded && group.activeItems.length > 3 && (
                      <button
                        type="button"
                        className="diag-expand-btn"
                        onClick={() => toggleGroupAll(group.key)}
                      >
                        收起低频记录 ▴
                      </button>
                    )}

                    {group.healthyItems.length > 0 && (
                      <div className="diag-healthy-wrap">
                        <div className="diag-healthy-bar">
                          <span className="diag-healthy-summary">
                            <span className="diag-check-mark" aria-hidden="true">
                              ✓
                            </span>
                            已达标 {group.healthyItems.length} 项：
                            {group.healthyItems.map((h) => h.name).join(' · ')}
                          </span>
                          <button
                            type="button"
                            className="diag-expand-btn"
                            aria-expanded={isHealthyExpanded}
                            onClick={() => toggleHealthyGroup(group.key)}
                          >
                            {isHealthyExpanded ? '收起 ▴' : '说明 ▾'}
                          </button>
                        </div>
                        {isHealthyExpanded && (
                          <div className="diag-spec-list compact">
                            {group.healthyItems.map((h) => (
                              <div key={h.key} className="diag-spec-row">
                                <span className="diag-spec-name">{h.name}</span>
                                <span className="diag-spec-desc">{h.desc}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}

              {model.phoneticFamilies.length > 0 && (
                <section className="diag-group-block">
                  <div className="diag-healthy-bar">
                    <span className="diag-healthy-summary">
                      <strong>声旁串记提示</strong> · 命中「
                      {model.phoneticFamilies[0].family.familyChar}」等{' '}
                      {model.phoneticFamilies.length} 组声旁家族（治一字，通一串）
                    </span>
                    <button
                      type="button"
                      className="diag-expand-btn"
                      aria-expanded={isFamiliesOpen}
                      onClick={() => setFamiliesExpanded(!isFamiliesOpen)}
                    >
                      {isFamiliesOpen ? '收起 ▴' : '展开 ▾'}
                    </button>
                  </div>
                  {isFamiliesOpen && (
                    <div className="diag-family-list">
                      {model.phoneticFamilies.map(({ family, matchedChars }) => (
                        <div key={family.familyChar} className="family-card">
                          <div className="family-head">
                            <span>
                              「{family.familyChar}」家族 · 命中：{matchedChars.join('、')}
                            </span>
                            <span
                              className={`family-tag ${
                                family.group === 'back_nasal' ? 'back' : 'front'
                              }`}
                            >
                              {family.group === 'back_nasal' ? '后鼻音' : '前鼻音'}{' '}
                              {family.pinyinHint}
                            </span>
                          </div>
                          <div className="diag-family-tip">{family.tip}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>

        <div className="modal-foot modal-foot-split">
          <div className="modal-foot-left">
            {confirmReset ? (
              <div className="reset-confirm-group">
                <button
                  type="button"
                  className="btn-mag danger"
                  onClick={() => {
                    onResetProfile();
                    setConfirmReset(false);
                  }}
                >
                  确认清空统计？
                </button>
                <button
                  type="button"
                  className="diag-expand-btn"
                  onClick={() => setConfirmReset(false)}
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn-mag danger"
                onClick={() => setConfirmReset(true)}
              >
                清空当前统计
              </button>
            )}
          </div>
          <div className="modal-foot-right">
            <button type="button" className="btn-mag" onClick={onExportImage}>
              导出分享海报
            </button>
            <button type="button" className="btn-mag primary" onClick={onGoAi}>
              ✨ 靶向特训
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
