import React from 'react';
import { isMobileOrTouchInputEnv } from '../core/input/mobileInput';

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  ) {
    return true;
  }
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(nav?.standalone);
}

export const RetentionHintLine: React.FC = () => {
  if (isStandalonePwa()) return null;

  const isMobile = isMobileOrTouchInputEnv();
  const text = isMobile
    ? '添加到主屏幕，随时开练'
    : '按 Ctrl+D / ⌘+D 收藏，方便下次复诊';

  return (
    <div className="retention-hint-line" aria-label="收藏提示">
      {text}
    </div>
  );
};
