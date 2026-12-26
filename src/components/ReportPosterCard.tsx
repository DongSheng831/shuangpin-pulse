import { forwardRef, type ReactNode } from 'react';
import type { CheckupSnapshot } from '../core/export/checkupSnapshot';

interface ReportPosterCardProps {
  snapshot: CheckupSnapshot;
}

function IssueLineIcon({ issueKey }: { issueKey: string }) {
  switch (issueKey) {
    case 'nasal':
      // Nose / resonance wave icon
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M3 10c2-4 4-4 6 0s4 4 6 0c1-2 2-2 2.5-1"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="10" cy="4.5" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'retroflex':
      // Tongue / speech arc icon
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M4 13.5c2.2-5 9.8-5 12 0"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M7 6.5h6M10 4v5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'nlfh':
      // Split sound waves icon
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M4 6.5h12M4 13.5h12M7.5 3.5l5 13"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'scheme_map':
      // Keycap grid blindspot icon
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <rect
            x="3"
            y="4"
            width="14"
            height="12"
            rx="2.5"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <path
            d="M7 9.5h6M10 7v5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'zero_initial':
      // Zero circle guide icon
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="6" stroke="currentColor" strokeWidth="2" />
          <circle cx="10" cy="10" r="2" fill="currentColor" />
        </svg>
      );
    case 'fullpy':
    case 'cross_scheme':
      // Crossing / habit switch arrows
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M4 7h11m0 0-2.5-2.5M15 7l-2.5 2.5M16 13H5m0 0 2.5-2.5M5 13l2.5 2.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'adjacent':
      // Target / adjacent slip icon
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <rect
            x="3"
            y="5"
            width="6"
            height="10"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <rect
            x="11"
            y="5"
            width="6"
            height="10"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M7.5 10h5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'transpose':
      // Swap / reverse order icon
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M6 14V6m0 0-2.5 2.5M6 6l2.5 2.5M14 6v8m0 0-2.5-2.5M14 14l2.5-2.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    default:
      // Healthy check badge
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="2" />
          <path
            d="M6.8 10.2 9 12.4l4.4-4.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

function renderPrescriptionText(text: string): ReactNode {
  const match = text.match(/^(.*?)(「[^」]+」)(.*)$/);
  if (!match) return text;
  return (
    <>
      {match[1]}
      <span className="cp-prescription-focus">{match[2]}</span>
      {match[3]}
    </>
  );
}

export const ReportPosterCard = forwardRef<HTMLDivElement, ReportPosterCardProps>(
  ({ snapshot }, ref) => {
    const {
      schemeName,
      dateStr,
      scopeLabel,
      wpm,
      accuracy,
      errorCount,
      rounds,
      topIssues,
      hasIssues,
      primaryPrescription,
      speedBadge
    } = snapshot;

    const wpmDigits = String(wpm).length;
    const wpmFontSize = wpmDigits >= 4 ? 70 : wpmDigits === 3 ? 86 : 94;
    const denseIssues = topIssues.length >= 3;

    return (
      <article ref={ref} className="clinic-poster">
        {/* Full-bleed inline SVG slanted geometric pop background */}
        <svg
          className="cp-bg-svg"
          viewBox="0 0 540 960"
          width="540"
          height="960"
          aria-hidden="true"
        >
          {/* Warm off-white base */}
          <rect x="0" y="0" width="540" height="960" fill="#FFFDF7" />

          {/* Subtle warm sunbeam rays in middle canvas */}
          <polygon points="270,480 0,250 0,340" fill="#FFF3D6" />
          <polygon points="270,480 540,210 540,305" fill="#FFF3D6" />
          <polygon points="270,480 0,610 0,720" fill="#FFF3D6" />
          <polygon points="270,480 540,565 540,680" fill="#FFF3D6" />

          {/* Top slanted vibrant orange header */}
          <polygon points="0,0 540,0 540,144 0,192" fill="#F2541B" />
          <polygon points="0,184 540,136 540,148 0,196" fill="#FFC61A" />
          <polygon points="0,194 540,146 540,152 0,200" fill="#14263C" />

          {/* Side slanted orange geometric accent blocks */}
          <polygon points="0,378 82,422 0,482" fill="#F2541B" />
          <polygon points="540,348 456,396 540,456" fill="#F2541B" />
          <polygon points="0,566 64,604 0,656" fill="#FFC61A" />
          <polygon points="540,584 474,622 540,670" fill="#14263C" opacity="0.1" />

          {/* Minimalist halftone accent dots */}
          <circle cx="492" cy="112" r="4" fill="#FFC61A" opacity="0.8" />
          <circle cx="510" cy="108" r="3" fill="#FFFDF7" opacity="0.7" />
          <circle cx="476" cy="118" r="2.5" fill="#FFFDF7" opacity="0.65" />
          <circle cx="32" cy="340" r="3.5" fill="#F2541B" opacity="0.32" />
          <circle cx="46" cy="352" r="2.5" fill="#14263C" opacity="0.22" />
        </svg>

        <div className="cp-content">
          {/* Layer 1: Top Slanted Brand Header */}
          <header className="cp-header">
            <div className="cp-header-top">
              <div className="cp-brand-lockup">
                <svg
                  className="cp-brand-cross"
                  viewBox="0 0 44 44"
                  width="40"
                  height="40"
                  aria-hidden="true"
                >
                  <rect
                    x="3"
                    y="3"
                    width="38"
                    height="38"
                    rx="10"
                    fill="#14263C"
                  />
                  <rect
                    x="1"
                    y="1"
                    width="38"
                    height="38"
                    rx="10"
                    fill="#FFFDF7"
                    stroke="#14263C"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M16 8h8v8h8v8h-8v8h-8v-8H8v-8h8V8Z"
                    fill="#F2541B"
                  />
                  <path
                    d="M10 20h5.5l2.2-5 3.6 9.5 2.5-4.5H30"
                    fill="none"
                    stroke="#FFFDF7"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="cp-brand-title">双拼诊所</span>
              </div>

              <div className="cp-header-meta">
                <span className="cp-header-en">SHUANGPIN PULSE · CHECKUP</span>
                <span className="cp-header-date tabular-nums">
                  {dateStr} · {scopeLabel}
                </span>
              </div>
            </div>

            <div className="cp-subtitle-tag">「打字手速诊断书」</div>
          </header>

          {/* Layer 2: Core Speed Visual Anchor */}
          <section className="cp-speed-zone" aria-label="核心手速指标">
            <div className="cp-speed-left">
              <div className="cp-wpm-lockup">
                <span
                  className="cp-wpm-num tabular-nums"
                  style={{ fontSize: `${wpmFontSize}px` }}
                >
                  {wpm}
                </span>
                <span className="cp-wpm-unit">字/分</span>
              </div>
              <div className="cp-speed-ribbon">★ {speedBadge} ★</div>
            </div>

            <div className="cp-speed-pills tabular-nums">
              <div className="cp-stat-pill cp-stat-pill-acc">
                <span className="cp-pill-plus">+</span>
                <span>准确率 {accuracy}%</span>
              </div>
              <div className="cp-stat-pill cp-stat-pill-err">
                <span className="cp-pill-plus">+</span>
                <span>
                  错字 {errorCount} 次 / {rounds} 轮
                </span>
              </div>
            </div>
          </section>

          {/* Layer 3: Center Out-of-Frame Collage Hero (100% inline SVG + dynamic sticker pills) */}
          <section className="cp-collage-zone" aria-hidden="true">
            <svg
              className="cp-collage-svg"
              viewBox="0 0 540 296"
              width="540"
              height="296"
            >
              {/* Tilted Golden Yellow Frame */}
              <g transform="translate(270 150) rotate(-4.5)">
                <rect
                  x="-172"
                  y="-108"
                  width="344"
                  height="216"
                  rx="20"
                  fill="#14263C"
                  transform="translate(8 9)"
                />
                <rect
                  x="-172"
                  y="-108"
                  width="344"
                  height="216"
                  rx="20"
                  fill="#FFC61A"
                  stroke="#14263C"
                  strokeWidth="4.5"
                />
                <rect
                  x="-160"
                  y="-96"
                  width="320"
                  height="192"
                  rx="14"
                  fill="none"
                  stroke="#FFFDF7"
                  strokeWidth="2"
                  strokeDasharray="8 6"
                  opacity="0.7"
                />
              </g>

              {/* Radiating pop comic lines */}
              <path
                d="M72 44l14 10M60 66l16 3M468 50l-14 12M476 74l-16 4"
                stroke="#14263C"
                strokeWidth="3.5"
                strokeLinecap="round"
              />

              {/* ECG pulse cable connecting keyboard to clinic heart */}
              <path
                d="M170 96 C 170 60, 218 52, 248 70 L 262 70 L 270 46 L 281 86 L 291 58 L 299 70 L 326 70"
                fill="none"
                stroke="#FFFDF7"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M170 96 C 170 60, 218 52, 248 70 L 262 70 L 270 46 L 281 86 L 291 58 L 299 70 L 326 70"
                fill="none"
                stroke="#D94436"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Die-cut sticker 1: Vintage Mechanical Keyboard (breaking out left/bottom) */}
              <g transform="translate(178 178) rotate(-7)">
                {/* Drop shadow */}
                <rect
                  x="-126"
                  y="-64"
                  width="252"
                  height="128"
                  rx="18"
                  fill="#14263C"
                  transform="translate(7 9)"
                />
                {/* White sticker die-cut outline */}
                <rect
                  x="-131"
                  y="-69"
                  width="262"
                  height="138"
                  rx="22"
                  fill="#FFFDF7"
                />
                {/* Keyboard body */}
                <rect
                  x="-124"
                  y="-62"
                  width="248"
                  height="124"
                  rx="16"
                  fill="#14263C"
                />
                <rect
                  x="-116"
                  y="-54"
                  width="232"
                  height="108"
                  rx="11"
                  fill="#FFFDF7"
                  stroke="#14263C"
                  strokeWidth="2.5"
                />

                {/* Keycap Row 1 */}
                <rect x="-106" y="-44" width="26" height="24" rx="5" fill="#F2541B" stroke="#14263C" strokeWidth="2" />
                <rect x="-74" y="-44" width="26" height="24" rx="5" fill="#FFFDF7" stroke="#14263C" strokeWidth="2" />
                <rect x="-42" y="-44" width="26" height="24" rx="5" fill="#FFFDF7" stroke="#14263C" strokeWidth="2" />
                <rect x="-10" y="-44" width="26" height="24" rx="5" fill="#FFC61A" stroke="#14263C" strokeWidth="2" />
                <rect x="22" y="-44" width="26" height="24" rx="5" fill="#FFFDF7" stroke="#14263C" strokeWidth="2" />
                <rect x="54" y="-44" width="26" height="24" rx="5" fill="#FFFDF7" stroke="#14263C" strokeWidth="2" />
                <rect x="86" y="-44" width="20" height="24" rx="5" fill="#1F9D78" stroke="#14263C" strokeWidth="2" />

                {/* Keycap Row 2 */}
                <rect x="-106" y="-14" width="34" height="24" rx="5" fill="#14263C" />
                <rect x="-66" y="-14" width="26" height="24" rx="5" fill="#FFFDF7" stroke="#14263C" strokeWidth="2" />
                <rect x="-34" y="-14" width="26" height="24" rx="5" fill="#1F9D78" stroke="#14263C" strokeWidth="2" />
                <rect x="-2" y="-14" width="26" height="24" rx="5" fill="#FFFDF7" stroke="#14263C" strokeWidth="2" />
                <rect x="30" y="-14" width="26" height="24" rx="5" fill="#FFFDF7" stroke="#14263C" strokeWidth="2" />
                <rect x="62" y="-14" width="44" height="24" rx="5" fill="#F2541B" stroke="#14263C" strokeWidth="2" />

                {/* Keycap Row 3 (Spacebar) */}
                <rect x="-106" y="16" width="38" height="26" rx="5" fill="#FFC61A" stroke="#14263C" strokeWidth="2" />
                <rect x="-62" y="16" width="124" height="26" rx="6" fill="#14263C" />
                <rect x="-56" y="21" width="112" height="16" rx="4" fill="#FFFDF7" opacity="0.16" />
                <rect x="68" y="16" width="38" height="26" rx="5" fill="#FFC61A" stroke="#14263C" strokeWidth="2" />
              </g>

              {/* Die-cut sticker 2: Clinic Clipboard (breaking out right/top) */}
              <g transform="translate(382 146) rotate(6.5)">
                {/* Drop shadow */}
                <rect
                  x="-82"
                  y="-108"
                  width="164"
                  height="216"
                  rx="16"
                  fill="#14263C"
                  transform="translate(7 9)"
                />
                {/* White sticker die-cut outline */}
                <rect
                  x="-87"
                  y="-113"
                  width="174"
                  height="226"
                  rx="20"
                  fill="#FFFDF7"
                />
                {/* Clipboard backing */}
                <rect
                  x="-80"
                  y="-106"
                  width="160"
                  height="212"
                  rx="14"
                  fill="#14263C"
                />
                {/* Paper sheet */}
                <rect
                  x="-68"
                  y="-88"
                  width="136"
                  height="182"
                  rx="8"
                  fill="#FFFDF7"
                />
                {/* Metal clip */}
                <rect
                  x="-34"
                  y="-116"
                  width="68"
                  height="28"
                  rx="7"
                  fill="#FFC61A"
                  stroke="#14263C"
                  strokeWidth="3"
                />
                <circle cx="0" cy="-102" r="5" fill="#14263C" />

                {/* Medical cross + report header on paper */}
                <rect x="-54" y="-70" width="22" height="22" rx="5" fill="#F2541B" />
                <path
                  d="M-43 -65v12M-49 -59h12"
                  stroke="#FFFDF7"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <text
                  x="-24"
                  y="-59"
                  fill="#14263C"
                  fontSize="12"
                  fontWeight="900"
                  fontFamily="PingFang SC, Microsoft YaHei, sans-serif"
                >
                  双拼诊疗单
                </text>
                <text
                  x="-24"
                  y="-46"
                  fill="#1F9D78"
                  fontSize="8.5"
                  fontWeight="800"
                  letterSpacing="0.8"
                  fontFamily="ui-monospace, Consolas, monospace"
                >
                  CLINIC REPORT
                </text>

                {/* Checklist rows */}
                <path
                  d="M-50 -24l4 4 8-9"
                  fill="none"
                  stroke="#1F9D78"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="-32" y="-26" width="84" height="7" rx="3.5" fill="#14263C" opacity="0.85" />

                <path
                  d="M-50 2l4 4 8-9"
                  fill="none"
                  stroke="#1F9D78"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="-32" y="0" width="70" height="7" rx="3.5" fill="#14263C" opacity="0.7" />

                <circle cx="-44" cy="28" r="5" fill="#D94436" />
                <rect x="-32" y="25" width="76" height="7" rx="3.5" fill="#14263C" opacity="0.7" />

                {/* Mini ECG pulse chart at bottom of clipboard */}
                <rect
                  x="-54"
                  y="46"
                  width="108"
                  height="34"
                  rx="6"
                  fill="#FFF3D6"
                  stroke="#14263C"
                  strokeWidth="1.5"
                />
                <path
                  d="M-44 65h18l6-11 8 19 7-13 5 5h34"
                  fill="none"
                  stroke="#F2541B"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </svg>

            {/* Floating Pill Sticker 1: Dynamic Active Scheme Name */}
            <div className="cp-sticker-pill cp-sticker-scheme">
              <span className="cp-sticker-dot" />
              <span>{schemeName}</span>
            </div>

            {/* Floating Pill Sticker 2: Targeted Medicine */}
            <div className="cp-sticker-pill cp-sticker-rx">
              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <g transform="rotate(-35 10 10)">
                  <rect
                    x="3"
                    y="6"
                    width="14"
                    height="8"
                    rx="4"
                    fill="#FFFDF7"
                    stroke="#14263C"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M10 6h3a4 4 0 0 1 0 8h-3V6Z"
                    fill="#F2541B"
                    stroke="#14263C"
                    strokeWidth="1.8"
                  />
                </g>
              </svg>
              <span>靶向药</span>
            </div>
          </section>

          {/* Layer 4: Diagnosis Result Card */}
          <section className="cp-diagnosis-card" aria-label="诊断结果">
            <div className="cp-diag-head">
              <span className="cp-diag-title">诊断结果 // DIAGNOSIS</span>
              <span
                className={`cp-diag-badge ${
                  hasIssues ? 'is-alert' : 'is-healthy'
                }`}
              >
                {hasIssues ? '9 维体检' : '全维达标'}
              </span>
            </div>

            <div
              className={`cp-issue-row ${
                denseIssues ? 'is-dense' : ''
              } ${!hasIssues ? 'is-healthy' : ''}`}
            >
              {topIssues.map((issue) => (
                <div
                  key={issue.key}
                  className={`cp-issue-chip ${
                    hasIssues ? 'is-issue' : 'is-healthy'
                  }`}
                >
                  <span className="cp-issue-icon">
                    <IssueLineIcon issueKey={issue.key} />
                  </span>
                  <span className="cp-issue-label">{issue.label}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Layer 5: Bottom Deep Navy Prescription Bar */}
          <footer className="cp-footer">
            <div className="cp-footer-text">
              <div className="cp-rx-eyebrow">RX · 诊所处方</div>
              <p className="cp-prescription-main">
                主治处方：{renderPrescriptionText(primaryPrescription)}
              </p>
              <div className="cp-footer-brand tabular-nums">
                shuangpinpulse.cc · 双拼手速专属认证
              </div>
            </div>

            {/* Bottom-right Circular Clinic Pulse Stamp SVG */}
            <svg
              className="cp-clinic-stamp"
              viewBox="0 0 88 88"
              width="78"
              height="78"
              aria-hidden="true"
            >
              <circle
                cx="44"
                cy="44"
                r="39"
                fill="rgba(242, 84, 27, 0.14)"
                stroke="#FFC61A"
                strokeWidth="3"
              />
              <circle
                cx="44"
                cy="44"
                r="32"
                fill="none"
                stroke="#F2541B"
                strokeWidth="2"
                strokeDasharray="4 3"
              />
              <path
                d="M18 44h10l4.5-10 6 20 5-13 4 3h22"
                fill="none"
                stroke="#FFC61A"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text
                x="44"
                y="26"
                textAnchor="middle"
                fill="#FFFDF7"
                fontSize="9.5"
                fontWeight="900"
                letterSpacing="1.2"
                fontFamily="PingFang SC, Microsoft YaHei, sans-serif"
              >
                诊所认证
              </text>
              <text
                x="44"
                y="68"
                textAnchor="middle"
                fill="#FFC61A"
                fontSize="8.5"
                fontWeight="800"
                letterSpacing="1.5"
                fontFamily="ui-monospace, Consolas, monospace"
              >
                PULSE
              </text>
            </svg>
          </footer>
        </div>
      </article>
    );
  }
);

ReportPosterCard.displayName = 'ReportPosterCard';
