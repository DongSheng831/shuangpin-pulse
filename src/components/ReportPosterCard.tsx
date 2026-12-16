import { forwardRef } from 'react';
import {
  buildDiagnosticPersona,
  computePosterMetrics,
  type PosterTheme
} from '../core/export/diagnosticPersona';
import type { UserArchive } from '../core/memory/types';
import type { ShuangpinScheme } from '../core/schemes/types';

interface ReportPosterCardProps {
  archive: UserArchive;
  scheme: ShuangpinScheme;
  posterTheme: PosterTheme;
}

const STICKER_TILTS = ['-5deg', '3.5deg', '-3.5deg'];

export const ReportPosterCard = forwardRef<HTMLDivElement, ReportPosterCardProps>(
  ({ archive, scheme, posterTheme }, ref) => {
    const persona = buildDiagnosticPersona(archive, scheme);
    const metrics = computePosterMetrics(archive, scheme);

    const isOrange = posterTheme === 'orange';
    const bgBase = isOrange ? '#FFF8EC' : '#FAF9F6';
    const bgBlock = isOrange ? '#FF5C00' : '#141414';
    const bgBeam = isOrange ? 'rgba(255, 213, 0, 0.22)' : 'rgba(230, 50, 34, 0.08)';
    const bgAccentLine = isOrange ? '#FFD500' : '#E63222';
    const keycapTop = isOrange ? '#FFFDF8' : '#FFFFFF';
    const keycapSide = isOrange ? '#E8DEC8' : '#DCD7CE';
    const keycapBorder = isOrange ? '#1A1A1A' : '#141414';

    return (
      <div
        ref={ref}
        className={`pop-poster-root pop-theme-${posterTheme}`}
      >
        {/* 底层斜切几何色块与动态斜向光束 SVG (540x810) */}
        <svg
          className="pop-bg-svg"
          viewBox="0 0 540 810"
          width="540"
          height="810"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <rect width="540" height="810" fill={bgBase} />
          {/* 动态斜向光束条纹 */}
          <polygon points="-60,260 440,-40 500,-40 -60,340" fill={bgBeam} />
          <polygon points="80,580 580,220 580,280 140,620" fill={bgBeam} />
          {/* 右上角切入大块亮橙/浓墨三角 */}
          <polygon points="315,0 540,0 540,210" fill={bgBlock} />
          <polygon points="300,0 315,0 540,210 540,224" fill={bgAccentLine} />
          {/* 底部约 30% 斜向上扬实心大底块 */}
          <polygon points="0,615 540,515 540,810 0,810" fill={bgBlock} />
          <polygon points="0,606 540,506 540,515 0,615" fill={bgAccentLine} />
        </svg>

        <div className="pop-poster-inner">
          {/* 1. 顶部倾斜超大标题区 (rotate(-5deg)) */}
          <header className="pop-header-tilt">
            <div className="pop-eyebrow-wrap">
              <span className="pop-eyebrow">SHUANGPIN PULSE · CHECKUP</span>
              <span className="pop-eyebrow-line" />
            </div>
            <h2 className="pop-headline">
              <span>{persona.headlineLine1}</span>
              <span>{persona.headlineLine2}</span>
            </h2>
          </header>

          {/* 2. 中央「16px 粗边框 + 破框白边贴纸」视觉焦点 */}
          <main className="pop-center-stage">
            <div className="pop-frame-tilt">
              {/* 右上角外侧：3 笔手绘感放射短线 + 竖向堆叠英文 */}
              <div className="pop-frame-doodle" aria-hidden="true">
                <svg width="56" height="48" viewBox="0 0 56 48" fill="none">
                  <path
                    d="M6 34 L18 10"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M18 39 L40 20"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M23 45 L49 38"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="pop-doodle-text">
                  <span>BE BOLD,</span>
                  <span>TYPE FAST</span>
                  <span className="pop-doodle-slash" />
                </div>
              </div>

              {/* 破框主贴纸卡（白边模切外轮廓 + 长投影，冲出上下边框） */}
              <div className="pop-hero-sticker">
                <div className="pop-sticker-left">
                  <span className="pop-sticker-tag">{persona.badge}</span>
                  <div className="pop-acc-big">
                    {metrics.overallAcc}
                    <span>%</span>
                  </div>
                  <div className="pop-pill-row">
                    <span className="pop-stat-pill">{metrics.avgWpm} 字/分</span>
                    <span className="pop-stat-pill light">
                      {metrics.totalChars} 字
                    </span>
                  </div>
                </div>

                {/* 微倾斜 3D 机械键帽 SVG */}
                <div className="pop-keycap-wrap" aria-hidden="true">
                  <svg width="118" height="122" viewBox="0 0 118 122" fill="none">
                    {/* 底座立体阴影 */}
                    <rect
                      x="10"
                      y="16"
                      width="98"
                      height="98"
                      rx="16"
                      fill={keycapBorder}
                    />
                    {/* 键帽侧面裙边 */}
                    <rect
                      x="6"
                      y="8"
                      width="98"
                      height="98"
                      rx="16"
                      fill={keycapSide}
                      stroke={keycapBorder}
                      strokeWidth="3.5"
                    />
                    {/* 键帽顶部凹面 */}
                    <rect
                      x="16"
                      y="15"
                      width="78"
                      height="74"
                      rx="11"
                      fill={keycapTop}
                      stroke={keycapBorder}
                      strokeWidth="2.5"
                    />
                    {/* 键帽字母 */}
                    <text
                      x="30"
                      y="47"
                      fontFamily="ui-monospace, Menlo, Consolas, monospace"
                      fontSize="28"
                      fontWeight="900"
                      fill={keycapBorder}
                    >
                      {metrics.highlightKey.letter}
                    </text>
                    {/* 键帽双拼韵母 */}
                    <text
                      x="30"
                      y="73"
                      fontFamily="ui-monospace, Menlo, Consolas, monospace"
                      fontSize="16"
                      fontWeight="800"
                      fill={isOrange ? '#FF5C00' : '#E63222'}
                    >
                      {metrics.highlightKey.sub}
                    </text>
                  </svg>
                </div>
              </div>

              {/* 画框下沿破框贴纸徽章：最倔强的 1~3 个字 或 满分通关斜章 */}
              <div className="pop-bottom-stickers">
                {metrics.stubbornTop3.length > 0 ? (
                  metrics.stubbornTop3.map(({ char, entry }, idx) => (
                    <div
                      key={char}
                      className="pop-char-badge"
                      style={{ transform: `rotate(${STICKER_TILTS[idx] || '-3deg'})` }}
                    >
                      <span className="pop-char-py">{entry.lastPy || '拼'}</span>
                      <span className="pop-char-han">{char}</span>
                      <span className="pop-char-code">
                        {(entry.lastCode || '--').toUpperCase()}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="pop-perfect-badge">★ 满分通关 · ZERO ERROR</div>
                )}
              </div>
            </div>
          </main>

          {/* 3. 底部撞色金句区 */}
          <footer className="pop-footer">
            <div className="pop-quote-block">
              <div className="pop-quote-lines">
                <span>{persona.encouragementLine1}</span>
                <span>{persona.encouragementLine2}</span>
              </div>
              <span className="pop-quote-bar" />
            </div>

            <div className="pop-colophon">
              双拼诊所 · {scheme.name} · {metrics.dateLabel}
            </div>
          </footer>
        </div>
      </div>
    );
  }
);

ReportPosterCard.displayName = 'ReportPosterCard';
