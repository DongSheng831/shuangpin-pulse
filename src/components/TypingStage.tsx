import React, { useEffect, useRef } from 'react';
import type { TypingToken } from '../core/pinyin/encoder';

export type HintMode = 'hidden' | 'current' | 'all';

export interface DiagFeedback {
  badge: string;
  badgeClass: 'badge-phonetic' | 'badge-motor' | 'badge-habit';
  title: string;
  tip: string;
}

interface TypingStageProps {
  tokens: TypingToken[];
  cursorIdx: number;
  inputBuffer: string;
  isSessionFinished: boolean;
  hintMode: HintMode;
  wrongIndices: Set<number>;
  altReadingMap: Map<number, string>;
  shakeIdx: number | null;
  shakeNonce: number;
  diagFeedback: DiagFeedback | null;
  imeWarning: string;
  schemeName: string;
  isClinicalMode?: boolean;
}

export const TypingStage: React.FC<TypingStageProps> = ({
  tokens,
  cursorIdx,
  inputBuffer,
  isSessionFinished,
  hintMode,
  wrongIndices,
  altReadingMap,
  shakeIdx,
  shakeNonce,
  diagFeedback,
  imeWarning,
  schemeName,
  isClinicalMode = false
}) => {
  const activeRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (activeRef.current && typeof activeRef.current.scrollIntoView === 'function') {
      activeRef.current.scrollIntoView({
        behavior: 'smooth',
        block: isClinicalMode ? 'center' : 'nearest'
      });
    }
  }, [cursorIdx, isClinicalMode]);

  return (
    <main className="stage-wrapper">
      <div className={`diag-bar ${diagFeedback ? 'visible' : ''}`}>
        {diagFeedback && (
          <>
            <span className={`diag-badge ${diagFeedback.badgeClass}`}>{diagFeedback.badge}</span>
            <span className="diag-title">{diagFeedback.title}</span>
            <span className="diag-tip">{diagFeedback.tip}</span>
          </>
        )}
      </div>

      <div
        className={`typing-stage ${isClinicalMode ? 'clinical-stage' : ''}`}
        tabIndex={0}
        aria-label="双拼练习区，请切换至英文输入法直接敲击键盘"
      >
        {tokens.map((t, idx) => {
          if (!t.isHan) {
            return (
              <span key={idx} className="char-punct">
                {t.char}
              </span>
            );
          }

          let stateClass = 'char-pending';
          if (idx < cursorIdx) {
            stateClass = 'char-done';
          } else if (idx === cursorIdx && !isSessionFinished) {
            stateClass = 'char-active';
          }

          const isWrong = wrongIndices.has(idx);
          const isAlt = altReadingMap.has(idx);
          if (isWrong) stateClass += ' char-wrong';

          const isCurrent = idx === cursorIdx && !isSessionFinished;
          const showCodeHint =
            hintMode === 'all' || (hintMode === 'current' && isCurrent);
          const showTopPy = isWrong || isAlt || showCodeHint;

          let topText = '\u00A0';
          let topColor = 'var(--ink-muted)';
          if (isWrong) {
            topColor = 'var(--vermilion)';
            topText = `${t.tonePinyin || t.pinyin} ${t.code.toUpperCase()}`;
          } else if (isAlt) {
            topColor = 'var(--indigo)';
            topText = altReadingMap.get(idx) || '';
          } else if (showCodeHint) {
            topColor = 'var(--ink-muted)';
            topText = t.code.toUpperCase();
          }

          const shouldShake = shakeIdx === idx;

          return (
            <span
              key={idx}
              ref={isCurrent ? activeRef : undefined}
              className="char-unit"
            >
              <span
                className="char-py"
                style={{ opacity: showTopPy ? 1 : 0, color: topColor }}
              >
                {topText}
              </span>
              <span
                key={shouldShake ? `shake-${shakeNonce}` : 'static'}
                className={`char-box ${stateClass} ${shouldShake ? 'shake-anim' : ''}`}
              >
                {t.char}
                {isCurrent && (
                  <span className="key-slots">
                    <span className={`key-dot ${inputBuffer.length >= 1 ? 'filled' : ''}`} />
                    <span className={`key-dot ${inputBuffer.length >= 2 ? 'filled' : ''}`} />
                  </span>
                )}
              </span>
            </span>
          );
        })}
      </div>

      <div className={`ime-hint ${imeWarning ? '' : 'subtle'}`}>
        {imeWarning ||
          `请确保当前为英文输入法状态，直接敲击${schemeName}两键（支持多音字通融）`}
      </div>
    </main>
  );
};
