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
          <span className="onboarding-meta-pill">免登录 · 3 秒开打</span>
        </div>
        <div className="modal-body">
          <p className="onboarding-lead">
            所有拼音解析、9 维病根诊断与键位热力均实时跟随所选方案，后续可在顶部刊头随时切换。
          </p>
          <div className="scheme-grid">
            {schemes.map((scheme) => {
              const isSelected = scheme.id === currentSchemeId;
              return (
                <button
                  key={scheme.id}
                  type="button"
                  className={`scheme-card ${isSelected ? 'active' : ''}`}
                  onClick={() => onSelectScheme(scheme.id)}
                >
                  <div className="scheme-card-head">
                    <span className="scheme-card-name">{scheme.name}</span>
                    <span className={`scheme-select-cta ${isSelected ? 'active' : ''}`}>
                      {isSelected ? '开始练习 →' : '选择此方案'}
                    </span>
                  </div>
                  <p className="scheme-card-tagline">{scheme.tagline}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
