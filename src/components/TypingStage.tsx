import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  hasNonAsciiOrImeMarker,
  isMobileOrTouchInputEnv,
  isPasteOrDropInputType,
  MAX_BURST_KEYS_PER_INPUT,
  MOBILE_IME_WARNING,
  MOBILE_INPUT_SENTINEL,
  parseMobileCompositionEnd,
  parseMobileInputValue
} from '../core/input/mobileInput';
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
  usesSemicolon: boolean;
  anyModalOpen: boolean;
  onMobileKey: (key: string) => void;
  onMobileBackspace: () => void;
  onMobileImeWarning: (msg: string) => void;
  onStageTapUnlockAudio: () => void;
  viewportResizeNonce?: number;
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
  isClinicalMode = false,
  usesSemicolon,
  anyModalOpen,
  onMobileKey,
  onMobileBackspace,
  onMobileImeWarning,
  onStageTapUnlockAudio,
  viewportResizeNonce = 0
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<HTMLSpanElement | null>(null);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);
  const handledBeforeInputRef = useRef(false);
  const lastInputValueRef = useRef(MOBILE_INPUT_SENTINEL);
  const [isSinkFocused, setIsSinkFocused] = useState(false);

  const resetSinkSentinel = useCallback(() => {
    const el = hiddenInputRef.current;
    if (!el) return;
    if (el.value !== MOBILE_INPUT_SENTINEL) {
      el.value = MOBILE_INPUT_SENTINEL;
    }
    lastInputValueRef.current = MOBILE_INPUT_SENTINEL;
    try {
      if (document.activeElement === el) {
        el.setSelectionRange(1, 1);
      }
    } catch {
      // Ignore selection errors on unsupported browsers
    }
  }, []);

  const focusSinkSynchronously = useCallback(() => {
    const el = hiddenInputRef.current;
    if (!el) return;
    if (document.activeElement !== el) {
      try {
        el.focus({ preventScroll: true });
      } catch {
        el.focus();
      }
    }
    if (el.value !== MOBILE_INPUT_SENTINEL) {
      el.value = MOBILE_INPUT_SENTINEL;
    }
    lastInputValueRef.current = MOBILE_INPUT_SENTINEL;
    try {
      el.setSelectionRange(1, 1);
    } catch {
      // Ignore selection errors
    }
  }, []);

  useEffect(() => {
    resetSinkSentinel();
  }, [resetSinkSentinel]);

  // Keep active character centered inside scrollable stage without touching input focus
  useEffect(() => {
    const activeEl = activeRef.current;
    const stageEl = stageRef.current;
    if (!activeEl) return;

    if (stageEl && stageEl.scrollHeight > stageEl.clientHeight + 4) {
      const targetTop =
        activeEl.offsetTop - stageEl.clientHeight / 2 + activeEl.offsetHeight / 2;
      stageEl.scrollTo({
        top: Math.max(0, targetTop),
        behavior: 'smooth'
      });
      return;
    }

    if (typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({
        behavior: 'smooth',
        block: isClinicalMode ? 'center' : 'nearest'
      });
    }
  }, [cursorIdx, isClinicalMode]);

  // On visualViewport resize, only adjust internal scroll container (never outer scroll/focus)
  useEffect(() => {
    if (viewportResizeNonce <= 0) return;
    const activeEl = activeRef.current;
    const stageEl = stageRef.current;
    if (activeEl && stageEl && stageEl.scrollHeight > stageEl.clientHeight + 4) {
      const targetTop =
        activeEl.offsetTop - stageEl.clientHeight / 2 + activeEl.offsetHeight / 2;
      stageEl.scrollTop = Math.max(0, targetTop);
    }
  }, [viewportResizeNonce]);

  useEffect(() => {
    const el = hiddenInputRef.current;
    if (!el) return;

    const onBeforeInput = (e: InputEvent) => {
      if (anyModalOpen) return;

      if (e.inputType === 'deleteContentBackward' && !isComposingRef.current) {
        handledBeforeInputRef.current = true;
        if (e.cancelable) e.preventDefault();
        onMobileBackspace();
        resetSinkSentinel();
        return;
      }

      if (isPasteOrDropInputType(e.inputType)) {
        handledBeforeInputRef.current = true;
        if (e.cancelable) e.preventDefault();
        onMobileImeWarning('已拦截粘贴操作，请直接手动敲击键盘练习');
        resetSinkSentinel();
        return;
      }

      if (
        (e.inputType === 'insertText' ||
          e.inputType === 'insertReplacementText') &&
        !isComposingRef.current &&
        typeof e.data === 'string' &&
        e.data.length > 0
      ) {
        const parsed = parseMobileInputValue(e.data, usesSemicolon);
        if (parsed.kind === 'ime_warning') {
          handledBeforeInputRef.current = true;
          if (e.cancelable) e.preventDefault();
          onMobileImeWarning(MOBILE_IME_WARNING);
          resetSinkSentinel();
          return;
        }
        if (
          parsed.kind === 'keys' &&
          parsed.keys.length > MAX_BURST_KEYS_PER_INPUT
        ) {
          handledBeforeInputRef.current = true;
          if (e.cancelable) e.preventDefault();
          onMobileImeWarning('已拦截异常批量输入，请手动逐键敲击');
          resetSinkSentinel();
          return;
        }
        if (parsed.kind === 'keys' && e.cancelable) {
          e.preventDefault();
          handledBeforeInputRef.current = true;
          for (const k of parsed.keys) {
            onMobileKey(k);
          }
          resetSinkSentinel();
        }
      }
    };

    el.addEventListener('beforeinput', onBeforeInput);
    return () => el.removeEventListener('beforeinput', onBeforeInput);
  }, [
    anyModalOpen,
    onMobileBackspace,
    onMobileImeWarning,
    onMobileKey,
    resetSinkSentinel,
    usesSemicolon
  ]);

  const handleStageClick = () => {
    if (!anyModalOpen && isMobileOrTouchInputEnv()) {
      focusSinkSynchronously();
    }
    onStageTapUnlockAudio();
  };

  const handleHiddenInput = (e: React.FormEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    if (anyModalOpen) {
      resetSinkSentinel();
      return;
    }

    if (isComposingRef.current) {
      if (hasNonAsciiOrImeMarker(el.value)) {
        onMobileImeWarning(MOBILE_IME_WARNING);
      }
      return;
    }

    if (handledBeforeInputRef.current) {
      handledBeforeInputRef.current = false;
      resetSinkSentinel();
      return;
    }

    const raw = el.value;
    const prev = lastInputValueRef.current;
    const parsed =
      raw.length < prev.length && raw.length === 0
        ? ({ kind: 'backspace' } as const)
        : parseMobileInputValue(raw, usesSemicolon);

    resetSinkSentinel();

    if (parsed.kind === 'backspace') {
      onMobileBackspace();
    } else if (parsed.kind === 'ime_warning') {
      onMobileImeWarning(MOBILE_IME_WARNING);
    } else if (parsed.kind === 'keys') {
      if (parsed.keys.length > MAX_BURST_KEYS_PER_INPUT) {
        onMobileImeWarning('已拦截异常批量输入，请手动逐键敲击');
        return;
      }
      for (const k of parsed.keys) {
        onMobileKey(k);
      }
    }
  };

  const handleCompositionStart = () => {
    isComposingRef.current = true;
  };

  const handleCompositionUpdate = (e: React.CompositionEvent<HTMLInputElement>) => {
    if (hasNonAsciiOrImeMarker(e.data)) {
      onMobileImeWarning(MOBILE_IME_WARNING);
    }
  };

  const handleCompositionEnd = (e: React.CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    handledBeforeInputRef.current = false;

    const payload = e.data || e.currentTarget.value;
    resetSinkSentinel();

    if (anyModalOpen) return;

    const parsed = parseMobileCompositionEnd(payload, usesSemicolon);
    if (parsed.kind === 'ime_warning') {
      onMobileImeWarning(MOBILE_IME_WARNING);
    } else if (parsed.kind === 'keys') {
      for (const k of parsed.keys) {
        onMobileKey(k);
      }
    }
  };

  return (
    <main className="stage-wrapper">
      {/* 固定挂载在稳定节点，不随视口/键盘状态重挂载，无 <form> 包裹 */}
      <input
        id="mobile-typing-input"
        ref={hiddenInputRef}
        type="password"
        name="sp-key-capture"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="done"
        data-1p-ignore="true"
        data-lpignore="true"
        data-typing-sink="true"
        className="mobile-typing-sink"
        aria-label="双拼隐藏输入框"
        defaultValue={MOBILE_INPUT_SENTINEL}
        onFocus={() => {
          setIsSinkFocused(true);
          resetSinkSentinel();
          onStageTapUnlockAudio();
        }}
        onBlur={() => setIsSinkFocused(false)}
        onInput={handleHiddenInput}
        onCompositionStart={handleCompositionStart}
        onCompositionUpdate={handleCompositionUpdate}
        onCompositionEnd={handleCompositionEnd}
        onPaste={(e) => {
          e.preventDefault();
          onMobileImeWarning('已拦截粘贴操作，请直接手动敲击键盘练习');
          resetSinkSentinel();
        }}
      />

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
        ref={stageRef}
        className={`typing-stage ${isClinicalMode ? 'clinical-stage' : ''}`}
        aria-label="双拼练习区，点击可直接开始输入"
        onClick={handleStageClick}
        onPaste={(e) => {
          e.preventDefault();
          onMobileImeWarning('已拦截粘贴操作，请直接手动敲击键盘练习');
        }}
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
            topText = t.code ? t.code.toUpperCase() : '\u00A0';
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

      {!isSinkFocused && !isSessionFinished && (
        <label
          htmlFor="mobile-typing-input"
          className="mobile-kbd-trigger"
          onClick={onStageTapUnlockAudio}
        >
          点击唤起手机键盘（英文 26 键直接输入）
        </label>
      )}

      <div className={`ime-hint ${imeWarning ? '' : 'subtle'}`}>
        {imeWarning ||
          (cursorIdx === 0 && !isSessionFinished
            ? `英文状态直接敲${schemeName}两键即可`
            : '\u00A0')}
      </div>
    </main>
  );
};
