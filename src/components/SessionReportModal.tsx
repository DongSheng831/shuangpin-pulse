import React from 'react';
import type { MentorDiagnosisCardData } from '../core/ai/mentorRouter';
import type { DiagnosisTelemetryPayload } from '../core/ai/telemetry';
import type { CharKineticTiming } from '../core/diagnosis/kinetics';
import { MentorDiagnosisCard } from './MentorDiagnosisCard';
import { RetentionHintLine } from './RetentionHintLine';

export type CharTiming = CharKineticTiming;

interface SessionReportModalProps {
  open: boolean;
  wpm: number;
  acc: number;
  wrongCount: number;
  wrongChars: string[];
  slowChars: CharTiming[];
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
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="stat-row">
            <div className="stat-box">
              <div className="stat-label">打字速度</div>
              <div className="stat-val">
                {wpm} <span style={{ fontSize: 12, fontWeight: 400 }}>字/分</span>
              </div>
            </div>
            <div className="stat-box">
              <div className="stat-label">本轮准确率</div>
              <div
                className="stat-val"
                style={{ color: acc >= 92 ? 'var(--pine)' : 'var(--vermilion)' }}
              >
                {acc}%
              </div>
            </div>
            <div className="stat-box">
              <div className="stat-label">出错次数</div>
              <div className="stat-val">{wrongCount}</div>
            </div>
          </div>

          <div>
            <div className="field-label">本轮出错汉字</div>
            <div className="chip-wrap">
              {wrongChars.length > 0 ? (
                wrongChars.map((c) => (
                  <span key={c} className="word-chip stubborn">
                    {c}
                  </span>
                ))
              ) : (
                <span style={{ color: 'var(--pine)', fontSize: 13 }}>
                  本轮全对，零失误通关！
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="field-label">犹豫最慢的 5 个字（伪熟练字）</div>
            <div className="chip-wrap">
              {slowChars.map((item, idx) => (
                <span key={`${item.char}-${idx}`} className="word-chip">
                  {item.char}{' '}
                  <small style={{ color: 'var(--ink-muted)' }}>{item.ms}ms</small>
                </span>
              ))}
            </div>
          </div>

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

        <div className="modal-foot">
          <button type="button" className="btn-mag" onClick={onExportImage}>
            导出体检长图
          </button>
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
  );
};
