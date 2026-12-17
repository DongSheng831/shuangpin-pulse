import React from 'react';
import { SOUND_MODE_LABEL, type SoundMode } from '../core/audio/keySound';
import type { HintMode } from './TypingStage';

interface SegmentedDockProps {
  hintMode: HintMode;
  soundMode: SoundMode;
  showMobileKeyboard?: boolean;
  onCycleHint: () => void;
  onReplayVoice: () => void;
  onCycleSound: () => void;
  onNextArticle: () => void;
  onRestart: () => void;
  onToggleMobileKeyboard?: () => void;
}

const HINT_LABEL: Record<HintMode, string> = {
  hidden: '提示: 关',
  current: '提示: 当前字',
  all: '提示: 全显'
};

export const SegmentedDock: React.FC<SegmentedDockProps> = ({
  hintMode,
  soundMode,
  showMobileKeyboard = false,
  onCycleHint,
  onReplayVoice,
  onCycleSound,
  onNextArticle,
  onRestart,
  onToggleMobileKeyboard
}) => {
  return (
    <div className="whisper-dock">
      <div className="segmented-bar" role="group" aria-label="练习快捷控制">
        <button
          type="button"
          className={`seg-btn ${hintMode !== 'hidden' ? 'active' : ''}`}
          onClick={onCycleHint}
          title="切换提示模式：隐藏 / 仅当前字 / 全显"
        >
          <svg className="ico" viewBox="0 0 24 24">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span>{HINT_LABEL[hintMode]}</span>
          <kbd>Alt+H</kbd>
        </button>

        <button
          type="button"
          className="seg-btn"
          onClick={onReplayVoice}
          title="用标准普通话再读两遍当前字或上个错字"
        >
          <svg className="ico" viewBox="0 0 24 24">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          </svg>
          <span>重读两遍</span>
          <kbd>Alt+V</kbd>
        </button>

        <button
          type="button"
          className={`seg-btn ${soundMode !== 'mute' ? 'active' : ''}`}
          onClick={onCycleSound}
          title="切换键盘敲击音效（麻将音 / 段落音 / 青轴 / 打字机 / 静音）"
        >
          <svg className="ico" viewBox="0 0 24 24">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
          <span>{SOUND_MODE_LABEL[soundMode]}</span>
          <kbd>Alt+S</kbd>
        </button>

        <button
          type="button"
          className="seg-btn"
          onClick={onNextArticle}
          title="轮换本训练营的下一篇不重复短文"
        >
          <svg className="ico" viewBox="0 0 24 24">
            <polyline points="17 1 21 5 17 9" />
            <path d="M3 11V9a4 4 0 0 1 4-4h14" />
            <polyline points="7 23 3 19 7 15" />
            <path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
          <span>换一篇</span>
          <kbd>Alt+N</kbd>
        </button>

        <button
          type="button"
          className="seg-btn"
          onClick={onRestart}
          title="重练当前短文"
        >
          <svg className="ico" viewBox="0 0 24 24">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
          <span>重练</span>
          <kbd>Alt+R</kbd>
        </button>

        {onToggleMobileKeyboard && (
          <button
            type="button"
            className={`seg-btn seg-mobile-only ${showMobileKeyboard ? 'active' : ''}`}
            onClick={onToggleMobileKeyboard}
            title="展开或收起 26 键方案键位图"
          >
            <svg className="ico" viewBox="0 0 24 24">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h12" />
            </svg>
            <span>{showMobileKeyboard ? '收起键位' : '键位图'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
