import React, { useEffect, useRef, useState } from 'react';

interface ClinicalCountdownBannerProps {
  phase: 'idle' | 'running' | 'finished';
  startPerfMs: number;
  wpm: number;
  acc: number;
  doneHan: number;
  title?: string;
  focus?: string;
  onExitClinical?: () => void;
}

const TOTAL_MS = 60000;
const SCALE_TICKS = ['60', '50', '40', '30', '20', '10', '00'];

export const ClinicalCountdownBanner: React.FC<ClinicalCountdownBannerProps> = ({
  phase,
  startPerfMs,
  wpm,
  acc,
  doneHan,
  title,
  focus,
  onExitClinical
}) => {
  const [tenths, setTenths] = useState(600);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (phase === 'idle') {
      setTenths(600);
      if (barRef.current) {
        barRef.current.style.transform = 'scaleX(1)';
      }
      return;
    }

    if (phase === 'finished') {
      setTenths(0);
      if (barRef.current) {
        barRef.current.style.transform = 'scaleX(0)';
      }
      return;
    }

    let rafId = 0;
    const tick = () => {
      const elapsed = Math.max(0, performance.now() - startPerfMs);
      const remainingMs = Math.max(0, TOTAL_MS - elapsed);
      const ratio = remainingMs / TOTAL_MS;
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
      const nextTenths = Math.ceil(remainingMs / 100);
      setTenths((prev) => (prev !== nextTenths ? nextTenths : prev));
      if (remainingMs > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, startPerfMs]);

  const wholeSec = Math.floor(tenths / 10);
  const decDigit = tenths % 10;
  const wholeStr = String(wholeSec).padStart(2, '0');

  let stateClass = 'state-idle';
  let statusText = 'ARMED · 首键启动';
  if (phase === 'finished') {
    stateClass = 'state-finished';
    statusText = 'TIME UP · 压测结束';
  } else if (phase === 'running') {
    if (tenths <= 50) {
      stateClass = 'state-critical';
      statusText = 'LAST 5 SEC · 冲刺收官';
    } else if (tenths <= 150) {
      stateClass = 'state-warning';
      statusText = 'FINAL 15S · 稳住节奏';
    } else {
      stateClass = 'state-running';
      statusText = 'RECORDING · 临床计时中';
    }
  }

  const isCriticalKick = phase === 'running' && tenths <= 50 && tenths > 0;
  const kickKey = isCriticalKick ? `kick-${wholeSec}` : 'static';

  return (
    <section
      className={`clinical-chrono-banner ${stateClass}`}
      aria-label="60 秒临床压测倒计时"
    >
      {(title || onExitClinical) && (
        <div className="chrono-top-strip">
          <div className="chrono-top-meta">
            <span className="article-topic-tag">60s 压测</span>
            {title && <span className="article-title">{title}</span>}
            {focus && <span className="article-focus">{focus}</span>}
          </div>
          {onExitClinical && (
            <button
              type="button"
              className="link-subtle"
              onClick={onExitClinical}
            >
              退出压测
            </button>
          )}
        </div>
      )}

      <div className="chrono-main-row">
        <div className="chrono-flank chrono-flank-left">
          <span className="chrono-eyebrow">CHRONOMETER · 60S</span>
          <span className="chrono-status">
            {phase === 'running' && <span className="chrono-live-dot" aria-hidden="true" />}
            <span>{statusText}</span>
          </span>
        </div>

        <div
          key={kickKey}
          className={`chrono-readout tabular-nums ${isCriticalKick ? 'chrono-kick' : ''}`}
        >
          <span className="chrono-whole">{wholeStr}</span>
          <span className="chrono-decimal">.{decDigit}</span>
          <span className="chrono-unit">SEC</span>
        </div>

        <div className="chrono-flank chrono-flank-right tabular-nums">
          <span className="chrono-eyebrow">LIVE METRICS</span>
          <span className="chrono-telemetry">
            已打 {doneHan} 字 · {wpm} 字/分 · 准确 {acc}%
          </span>
        </div>
      </div>

      <div className="chrono-ruler-wrap" aria-hidden="true">
        <div className="chrono-bar-track">
          <div ref={barRef} className="chrono-bar-fill" />
        </div>
        <div className="chrono-ticks tabular-nums">
          {SCALE_TICKS.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      </div>
    </section>
  );
};
