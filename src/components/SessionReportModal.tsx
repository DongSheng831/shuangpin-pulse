import React, { useEffect, useState } from 'react';
import type { MentorDiagnosisCardData } from '../core/ai/mentorRouter';
import type { DiagnosisTelemetryPayload } from '../core/ai/telemetry';
import type { CharKineticTiming } from '../core/diagnosis/kinetics';
import {
  buildStuckCharsList,
  formatDurationSec,
  type RoundReportSnapshot
} from '../core/export/roundReportSnapshot';
import { MentorDiagnosisCard } from './MentorDiagnosisCard';
import { ModalCloseButton } from './ModalCloseButton';
import { RetentionHintLine } from './RetentionHintLine';

export type CharTiming = CharKineticTiming;
export { buildStuckCharsList, formatDurationSec };

interface SessionReportModalProps {
  open: boolean;
  snapshot: RoundReportSnapshot;
  telemetry: DiagnosisTelemetryPayload | null;
  mentorDiagnosis: MentorDiagnosisCardData | null;
  mentorLoading: boolean;
  onClose: () => void;
  onNextArticle: () => void;
  onRestart: () => void;
  onRunTargetedTraining: () => void;
  onStartTargetedDrill: (text: string, title?: string, focus?: string) => void;
  onApplyExternalDiagnosis?: (data: {
    rootCauseAnalysis?: string;
    fixTips?: string[];
    targetedDrillText: string;
  }) => void;
  onOpenAiSettings: () => void;
  onExportImage: () => void;
  onToast: (msg: string) => void;
}

export const SessionReportModal: React.FC<SessionReportModalProps> = ({
  open,
  snapshot,
  telemetry,
  mentorDiagnosis,
  mentorLoading,
  onClose,
  onNextArticle,
  onRestart,
  onRunTargetedTraining,
  onStartTargetedDrill,
  onApplyExternalDiagnosis,
  onOpenAiSettings,
  onExportImage,
  onToast
}) => {
  const [healthyExpanded, setHealthyExpanded] = useState(false);

  useEffect(() => {
    if (!open) {
      setHealthyExpanded(false);
    }
  }, [open]);

  if (!open) return null;

  const { stuckChars, diagnosisSummary, checkup } = snapshot;
  const { wpm, accuracy: acc, errorCount: wrongCount } = checkup;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="本轮校对完成"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-head">
          <div className="modal-title-group">
            <div className="modal-title">本轮校对完成</div>
            <span className="session-meta-sub tabular-nums">
              {snapshot.schemeName} · {snapshot.articleTitle} · {snapshot.elapsedLabel}
            </span>
          </div>
          <ModalCloseButton onClick={onClose} />
        </div>

        <div className="modal-body modal-body-compact">
          {/* 顶部 3 项横向大数字 KPI */}
          <div className="stat-row stat-row-compact">
            <div className="stat-box">
              <div className="stat-label">打字速度</div>
              <div className="stat-val tabular-nums">
                {wpm} <span className="stat-unit">字/分</span>
              </div>
            </div>
            <div className="stat-box">
              <div className="stat-label">本轮准确率</div>
              <div
                className="stat-val tabular-nums"
                style={{ color: acc >= 92 ? 'var(--pine)' : 'var(--vermilion)' }}
              >
                {acc}%
              </div>
            </div>
            <div className="stat-box">
              <div className="stat-label">出错次数</div>
              <div
                className="stat-val tabular-nums"
                style={{ color: wrongCount > 0 ? 'var(--vermilion)' : 'var(--pine)' }}
              >
                {wrongCount}
              </div>
            </div>
          </div>

          {/* 合并单行「本轮卡壳字」 */}
          <section className="stuck-section" aria-label="本轮卡壳字">
            <div className="stuck-section-head">
              <span className="field-label" style={{ marginBottom: 0 }}>
                本轮卡壳字
              </span>
              {stuckChars.length > 0 && (
                <div className="stuck-legend">
                  <span className="stuck-legend-item">
                    <i className="diag-severity-dot high" aria-hidden="true" />
                    按错
                  </span>
                  <span className="stuck-legend-item">
                    <i className="diag-severity-dot medium" aria-hidden="true" />
                    犹豫偏慢
                  </span>
                </div>
              )}
            </div>

            {stuckChars.length > 0 ? (
              <div className="stuck-chip-wrap">
                {stuckChars.map((item) => (
                  <span
                    key={item.char}
                    className={`stuck-char-chip ${item.kind}`}
                  >
                    <span className="stuck-char-han">{item.char}</span>
                    {item.code && (
                      <span className="stuck-char-code tabular-nums">
                        {item.code}
                      </span>
                    )}
                    {item.ms !== null && (
                      <span className="stuck-char-sec tabular-nums">
                        {item.durationLabel}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            ) : (
              <div className="stuck-empty-ok">
                ✓ 本轮全对且击键干脆，零卡壳通关！
              </div>
            )}
          </section>

          {/* 下方双栏：左列诊断处方 + 右列 9 维简析 */}
          <div className="session-two-col">
            <div className="session-col-left">
              <MentorDiagnosisCard
                telemetry={telemetry}
                diagnosis={mentorDiagnosis}
                loading={mentorLoading}
                onStartTargetedDrill={onStartTargetedDrill}
                onApplyExternalDiagnosis={onApplyExternalDiagnosis}
                onOpenAiSettings={onOpenAiSettings}
                onToast={onToast}
              />
            </div>

            <aside className="session-diag-card" aria-label="9 维简析">
              <div className="session-diag-head">
                <span className="session-diag-title">9 维简析</span>
                <span className="session-diag-count tabular-nums">
                  {diagnosisSummary.abnormalCount > 0
                    ? `${diagnosisSummary.abnormalCount} 项异常`
                    : '全部达标'}
                </span>
              </div>

              {diagnosisSummary.topAbnormal.length > 0 ? (
                <div className="session-diag-list">
                  {diagnosisSummary.topAbnormal.slice(0, 4).map((dim) => (
                    <div key={dim.key} className="session-diag-item">
                      <div className="session-diag-row">
                        <span className="session-diag-name">
                          <i
                            className={`diag-severity-dot ${dim.severity}`}
                            aria-hidden="true"
                          />
                          {dim.name}
                        </span>
                        <span className="session-diag-num tabular-nums">
                          {dim.count} 次
                        </span>
                      </div>
                      <div className="diag-share-track" aria-hidden="true">
                        <div
                          className={`diag-share-fill ${dim.severity}`}
                          style={{ width: `${Math.max(8, dim.sharePct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="session-diag-all-ok">
                  ✓ 本轮 9 项语音与键位维度全部达标，节奏稳健。
                </div>
              )}

              {diagnosisSummary.healthyNames.length > 0 && (
                <div className="session-diag-healthy-wrap">
                  <button
                    type="button"
                    className="session-diag-healthy-btn"
                    aria-expanded={healthyExpanded}
                    onClick={() => setHealthyExpanded((v) => !v)}
                  >
                    <span>已达标 {diagnosisSummary.healthyCount} 项 ✓</span>
                    <span>{healthyExpanded ? '▴' : '▾'}</span>
                  </button>
                  {healthyExpanded && (
                    <div className="session-diag-healthy-list">
                      {diagnosisSummary.healthyNames.join(' · ')}
                    </div>
                  )}
                </div>
              )}

              <div className="checkup-prescription-line">
                <span className="checkup-prescription-label">主治处方</span>
                <span>{checkup.primaryPrescription}</span>
              </div>
            </aside>
          </div>

          <RetentionHintLine />
        </div>

        <div className="modal-foot modal-foot-split">
          <div className="modal-foot-left">
            <button
              type="button"
              className="foot-aux-link"
              onClick={onExportImage}
            >
              <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <span>导出分享海报</span>
            </button>
          </div>
          <div className="modal-foot-right">
            <button type="button" className="btn-mag" onClick={onRestart}>
              重练
            </button>
            <button type="button" className="btn-mag" onClick={onNextArticle}>
              换下一篇
            </button>
            <button
              type="button"
              className="btn-mag primary"
              onClick={onRunTargetedTraining}
            >
              开始靶向特训
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
