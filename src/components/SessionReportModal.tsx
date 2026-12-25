import React from 'react';
import type { MentorDiagnosisCardData } from '../core/ai/mentorRouter';
import type { DiagnosisTelemetryPayload } from '../core/ai/telemetry';
import type { CharKineticTiming } from '../core/diagnosis/kinetics';
import { MentorDiagnosisCard } from './MentorDiagnosisCard';
import { ModalCloseButton } from './ModalCloseButton';
import { RetentionHintLine } from './RetentionHintLine';

export type CharTiming = CharKineticTiming;

export interface StuckCharItem {
  char: string;
  ms: number | null;
  kind: 'wrong' | 'slow';
}

export function formatDurationSec(ms: number): string {
  return `${(Math.max(0, ms) / 1000).toFixed(1)}s`;
}

export function buildStuckCharsList(
  wrongChars: string[],
  charTimings: CharTiming[],
  slowFallback: CharTiming[] = []
): StuckCharItem[] {
  const sourceTimings = charTimings.length > 0 ? charTimings : slowFallback;
  const maxMsByChar = new Map<string, number>();
  for (const item of sourceTimings) {
    const prev = maxMsByChar.get(item.char) ?? 0;
    if (item.ms > prev) {
      maxMsByChar.set(item.char, item.ms);
    }
  }

  const wrongSet = new Set<string>();
  const wrongItems: StuckCharItem[] = [];
  for (const ch of wrongChars) {
    if (!ch || wrongSet.has(ch)) continue;
    wrongSet.add(ch);
    wrongItems.push({
      char: ch,
      ms: maxMsByChar.get(ch) ?? null,
      kind: 'wrong'
    });
  }
  wrongItems.sort((a, b) => (b.ms ?? -1) - (a.ms ?? -1));

  const slowThresholdMs = wrongItems.length === 0 ? 650 : 750;
  const slowCandidates = Array.from(maxMsByChar.entries())
    .filter(([ch, ms]) => !wrongSet.has(ch) && ms >= slowThresholdMs)
    .sort((a, b) => b[1] - a[1])
    .slice(0, Math.max(0, Math.min(4, 8 - wrongItems.length)))
    .map(([char, ms]) => ({
      char,
      ms,
      kind: 'slow' as const
    }));

  return [...wrongItems, ...slowCandidates].slice(0, 8);
}

interface SessionReportModalProps {
  open: boolean;
  wpm: number;
  acc: number;
  wrongCount: number;
  wrongChars: string[];
  slowChars: CharTiming[];
  charTimings?: CharTiming[];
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
  wpm,
  acc,
  wrongCount,
  wrongChars,
  slowChars,
  charTimings = [],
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
  if (!open) return null;

  const stuckChars = buildStuckCharsList(wrongChars, charTimings, slowChars);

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
      <div className="modal-panel narrow">
        <div className="modal-head">
          <div className="modal-title">本轮校对完成</div>
          <ModalCloseButton onClick={onClose} />
        </div>

        <div className="modal-body modal-body-compact">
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
              <div className="stat-val tabular-nums">{wrongCount}</div>
            </div>
          </div>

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
                    {item.ms !== null && (
                      <span className="stuck-char-sec tabular-nums">
                        {formatDurationSec(item.ms)}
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

          <MentorDiagnosisCard
            telemetry={telemetry}
            diagnosis={mentorDiagnosis}
            loading={mentorLoading}
            onStartTargetedDrill={onStartTargetedDrill}
            onApplyExternalDiagnosis={onApplyExternalDiagnosis}
            onOpenAiSettings={onOpenAiSettings}
            onToast={onToast}
          />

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
              <span>导出体检长图</span>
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
              ✨ 靶向特训
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
