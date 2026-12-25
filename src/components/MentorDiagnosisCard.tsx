import React, { useEffect, useState } from 'react';
import type { MentorDiagnosisCardData } from '../core/ai/mentorRouter';
import { parsePastedAiText } from '../core/ai/pasteParser';
import {
  buildMentorDiagnosisPrompt,
  type DiagnosisTelemetryPayload
} from '../core/ai/telemetry';

interface MentorDiagnosisCardProps {
  telemetry: DiagnosisTelemetryPayload | null;
  diagnosis: MentorDiagnosisCardData | null;
  loading: boolean;
  onStartTargetedDrill: (text: string, title?: string, focus?: string) => void;
  onApplyExternalDiagnosis?: (data: {
    rootCauseAnalysis?: string;
    fixTips?: string[];
    targetedDrillText: string;
  }) => void;
  onOpenAiSettings: () => void;
  onToast: (msg: string) => void;
}

export const MentorDiagnosisCard: React.FC<MentorDiagnosisCardProps> = ({
  telemetry,
  diagnosis,
  loading,
  onStartTargetedDrill,
  onApplyExternalDiagnosis,
  onOpenAiSettings,
  onToast
}) => {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [drillExpanded, setDrillExpanded] = useState(false);

  useEffect(() => {
    setDrillExpanded(false);
  }, [diagnosis?.targetedDrillText]);

  if (!telemetry && !loading && !diagnosis) return null;

  const handleCopyPrompt = () => {
    if (!telemetry) return;
    const prompt = buildMentorDiagnosisPrompt(telemetry);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(prompt).catch(() => {});
    } else {
      const ta = document.createElement('textarea');
      ta.value = prompt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // Ignore
      }
      document.body.removeChild(ta);
    }
    onToast('已复制 V3 结构化问诊 Prompt，可粘贴给豆包 / DeepSeek / Kimi');
  };

  const handleLoadPasted = () => {
    const parsed = parsePastedAiText(pastedText);
    if (!parsed.ok) {
      onToast(parsed.error);
      return;
    }

    setPasteOpen(false);
    setPastedText('');

    if (
      (parsed.rootCauseAnalysis || (parsed.fixTips && parsed.fixTips.length > 0)) &&
      onApplyExternalDiagnosis
    ) {
      onApplyExternalDiagnosis({
        rootCauseAnalysis: parsed.rootCauseAnalysis,
        fixTips: parsed.fixTips,
        targetedDrillText: parsed.text
      });
      onToast('已解析外部 AI 处方并回填卡片，点击「一键开练此靶向短文」即可开打');
      return;
    }

    onStartTargetedDrill(
      parsed.text,
      parsed.title || 'AI 外部问诊特训',
      parsed.focus || '外部 AI 靶向短文'
    );
  };

  const drillHanCount = diagnosis?.targetedDrillText
    ? (diagnosis.targetedDrillText.match(/[\u4e00-\u9fa5]/g) || []).length
    : 0;

  return (
    <div className="mentor-card">
      <div className="mentor-card-head">
        <span className="mentor-card-title">V3 MENTOR · 诊断处方</span>
        <span className="mentor-badge">
          {loading ? '正在问诊...' : diagnosis?.sourceBadge || 'L3 · 本地加强诊断引擎'}
        </span>
      </div>

      {telemetry && (
        <div className="mentor-kinetics-bar tabular-nums">
          <span>首键启动 {telemetry.kinetics.avgStartLatencyMs}ms</span>
          <span className="mentor-dot" aria-hidden="true">
            ·
          </span>
          <span>字内双拍 {telemetry.kinetics.avgIntraLatencyMs}ms</span>
          <span className="mentor-dot" aria-hidden="true">
            ·
          </span>
          <span className="mentor-profile-tag">
            {telemetry.kinetics.profileLabel}
          </span>
        </div>
      )}

      {loading && !diagnosis ? (
        <div className="mentor-loading">正在结合两段式 IKI 动力学与 9 维病根生成靶向处方...</div>
      ) : diagnosis ? (
        <>
          <div className="mentor-section">
            <div className="mentor-section-label">核心病根剖析</div>
            <p className="mentor-analysis-text">{diagnosis.rootCauseAnalysis}</p>
          </div>

          {diagnosis.fixTips.length > 0 && (
            <div className="mentor-section">
              <div className="mentor-section-label">纠偏口诀与指法建议</div>
              <ul className="mentor-tips-list">
                {diagnosis.fixTips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          {diagnosis.targetedDrillText && (
            <div className="mentor-section">
              <div className="mentor-drill-head">
                <span className="mentor-section-label">
                  靶向强化短文（{drillHanCount} 字）
                </span>
                <button
                  type="button"
                  className="diag-expand-btn"
                  aria-expanded={drillExpanded}
                  onClick={() => setDrillExpanded((v) => !v)}
                >
                  {drillExpanded ? '收起短文 ▴' : '展开短文 ▾'}
                </button>
              </div>
              <div
                className={`mentor-drill-preview ${
                  drillExpanded ? '' : 'mentor-drill-collapsed'
                }`}
              >
                {diagnosis.targetedDrillText}
              </div>
            </div>
          )}

          <div className="mentor-actions-bar">
            {diagnosis.targetedDrillText && (
              <button
                type="button"
                className="btn-mag primary"
                onClick={() =>
                  onStartTargetedDrill(
                    diagnosis.targetedDrillText,
                    'V3 靶向强化短文',
                    telemetry?.topRootCauses[0]?.name || '综合节奏巩固'
                  )
                }
              >
                一键开练此靶向短文
              </button>
            )}
            <button type="button" className="btn-mag" onClick={handleCopyPrompt}>
              复制专属问诊 Prompt
            </button>
            <button
              type="button"
              className="btn-mag"
              onClick={() => setPasteOpen((v) => !v)}
            >
              粘贴 AI 短文开练
            </button>
            <button type="button" className="link-subtle" onClick={onOpenAiSettings}>
              API 设置
            </button>
          </div>

          {pasteOpen && (
            <div className="mentor-paste-box">
              <textarea
                className="field-input"
                rows={3}
                style={{ padding: '8px 10px', height: 'auto', fontSize: 13 }}
                placeholder="可直接粘贴外部 AI（豆包/DeepSeek/Kimi）返回的整段 JSON 或纯中文短文..."
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn-mag"
                  style={{ height: 30, padding: '0 10px', fontSize: 12.5 }}
                  onClick={() => setPasteOpen(false)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="btn-mag primary"
                  style={{ height: 30, padding: '0 12px', fontSize: 12.5 }}
                  onClick={handleLoadPasted}
                >
                  载入打字区
                </button>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
};
