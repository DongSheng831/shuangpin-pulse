import React from 'react';
import { SCHEME_META_LIST } from '../core/schemes/meta';
import type { SchemeId } from '../core/schemes/types';

interface OnboardingModalProps {
  open: boolean;
  currentSchemeId: SchemeId;
  onSelectScheme: (id: SchemeId) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  currentSchemeId,
  onSelectScheme
}) => {
  if (!open) return null;

  const schemes = SCHEME_META_LIST;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="选择你的双拼方案">
      <div className="modal-panel">
        <div className="modal-head">
          <div className="modal-title">双拼诊所 · 选择你的双拼方案</div>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-muted)' }}>
            免登录 · 3 秒开打
          </span>
        </div>
        <div className="modal-body">
          <div style={{ fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
            所有拼音解析、7 维病根诊断与键位热力均实时跟随所选方案，后续可在顶部刊头随时切换。
          </div>
          <div className="scheme-grid">
            {schemes.map((scheme) => (
              <button
                key={scheme.id}
                type="button"
                className={`scheme-card ${scheme.id === currentSchemeId ? 'active' : ''}`}
                onClick={() => onSelectScheme(scheme.id)}
              >
                <div className="scheme-card-head">
                  <span className="scheme-card-name">{scheme.name}</span>
                  <span className="scheme-card-en">{scheme.englishName}</span>
                </div>
                <div className="scheme-badges">
                  {scheme.previewBadges.map((b) => (
                    <span key={b} className="scheme-badge">
                      {b}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
