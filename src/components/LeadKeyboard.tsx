import React from 'react';
import { getKeyboardRows } from '../core/schemes/keyboardLayout';
import type { ShuangpinScheme } from '../core/schemes/types';

export interface KeyStat {
  ok: number;
  err: number;
  totalMs: number;
  count: number;
}

interface LeadKeyboardProps {
  scheme: ShuangpinScheme;
  pressedKeys: Set<string>;
  guideKeys: string[];
  keyStats: Record<string, KeyStat>;
  onKeyClick: (key: string) => void;
}

export const LeadKeyboard: React.FC<LeadKeyboardProps> = ({
  scheme,
  pressedKeys,
  guideKeys,
  keyStats,
  onKeyClick
}) => {
  const rows = getKeyboardRows(scheme.usesSemicolon);
  const guideSet = new Set(guideKeys);

  const hasHeatData = Object.keys(keyStats).some(
    (k) => (keyStats[k]?.count || 0) >= 2
  );

  return (
    <section className="keyboard-section">
      <div className="keyboard-grid">
        {rows.map((rowKeys, rIdx) => {
          const rowClass =
            rIdx === 1 && scheme.usesSemicolon
              ? 'kb-row row-2-27'
              : `kb-row row-${rIdx + 1}`;
          return (
            <div key={rIdx} className={rowClass}>
              {rowKeys.map((k) => {
                const info = scheme.keyLabels[k] || { sub: '', sh: '' };
                const st = keyStats[k];
                let heatClass = '';
                if (st && st.count >= 2) {
                  const acc = st.ok / (st.ok + st.err);
                  const avgMs = st.totalMs / st.count;
                  if (acc < 0.85) heatClass = 'heat-bad';
                  else if (acc < 0.92 || avgMs > 650) heatClass = 'heat-slow';
                  else heatClass = 'heat-good';
                }

                const classes = [
                  'kb-key',
                  heatClass,
                  pressedKeys.has(k) ? 'pressed' : '',
                  guideSet.has(k) ? 'guide-pulse' : ''
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <button
                    key={k}
                    type="button"
                    className={classes}
                    onClick={() => onKeyClick(k)}
                    aria-label={`按键 ${k.toUpperCase()}`}
                  >
                    <div className="kb-top">
                      <span className="kb-letter">{k.toUpperCase()}</span>
                      {info.sh && <span className="kb-sh">{info.sh}</span>}
                    </div>
                    <div className="kb-sub">{info.sub}</div>
                    <div className="kb-heat-bar" />
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="kb-legend">
        {hasHeatData ? (
          <div className="legend-dots">
            <span className="legend-dot">
              <i style={{ background: 'var(--pine)' }} />
              熟练
            </span>
            <span className="legend-dot">
              <i style={{ background: 'var(--ochre)' }} />
              偏慢
            </span>
            <span className="legend-dot">
              <i style={{ background: 'var(--vermilion)' }} />
              易错
            </span>
          </div>
        ) : (
          <span />
        )}
        <div>{scheme.summaryRule}</div>
      </div>
    </section>
  );
};
