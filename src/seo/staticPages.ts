import { CONTACT_INFO } from '../core/contact';
import { encodeSyllable } from '../core/pinyin/encoder';
import { getKeyboardRows } from '../core/schemes/keyboardLayout';
import { getSchemeSlug, listSchemes } from '../core/schemes/registry';
import type { SchemeId, ShuangpinScheme } from '../core/schemes/types';

export interface StaticSeoPage {
  route: string;
  fileName: string;
  html: string;
}

const SITE_ORIGIN = 'https://shuangpinpulse.cc';
const ZERO_INITIAL_SYLLABLES = [
  'a', 'o', 'e', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'er'
] as const;

interface SchemeGuideMeta {
  pageTitle: string;
  description: string;
  keywords: string;
  tagline: string;
  zeroRuleSummary: string;
  highlights: string[];
  mnemonics: { row: string; text: string }[];
}

const SCHEME_GUIDE_META: Record<SchemeId, SchemeGuideMeta> = {
  zrm: {
    pageTitle: '自然码双拼键位表与记忆口诀 - 双拼诊所',
    description:
      '自然码双拼完整声母韵母键位对照表、26 键布局图、零声母双写/首尾键规则与分排记忆口诀。支持在线切换自然码直接练习与 9 维盲区诊断。',
    keywords: '自然码双拼,自然码键位表,自然码双拼口诀,自然码零声母,双拼练习',
    tagline: '国内最早且最经典的 26 键双拼方案，许多后续方案均以其声母与基础键位为蓝本。',
    zeroRuleSummary: '零声母采用「双写或首尾键」：单字母韵母双写（如 a→aa），双字母保持原样（如 an→an），三字母取首字母加韵母键（如 ang→ah）。',
    highlights: [
      '纯 26 字母键位，无需占用分号（;）键，笔记本与手机端均顺手。',
      '翘舌声母固定在 V(zh)、I(ch)、U(sh)，因为这三个键永不做单字母声母。',
      '零声母符合直觉：a→aa、o→oo、e→ee、ai→ai、an→an、ang→ah。'
    ],
    mnemonics: [
      { row: '上排 Q–P', text: 'Q(iu) W(ia/ua) E(e) R(er/uan) T(üe) Y(ing/uai) U(u/sh) I(i/ch) O(o/uo) P(un)' },
      { row: '中排 A–L', text: 'A(a) S(ong/iong) D(iang/uang) F(en) G(eng) H(ang) J(an) K(ao) L(ai)' },
      { row: '下排 Z–M', text: 'Z(ei) X(ie) C(iao) V(ü/ui/zh) B(ou) N(in) M(ian)' }
    ]
  },
  xiaohe: {
    pageTitle: '小鹤双拼键位表与记忆口诀 - 双拼诊所',
    description:
      '小鹤双拼完整声母韵母键位表、26 键指法布局图、零声母规则与经典分排记忆口诀。支持在双拼诊所一键切换小鹤双拼开打。',
    keywords: '小鹤双拼,小鹤双拼键位表,小鹤双拼口诀,小鹤双拼练习,双拼键位图',
    tagline: '当前极受欢迎的 26 键现代双拼方案，兼顾左右手击键平衡与低重码指法节奏。',
    zeroRuleSummary: '零声母采用「双写或首尾键」：单字母双写（a→aa、e→ee），双字母原样输入（ai→ai、en→en），三字母取首字母加韵母键（ang→ah、eng→eg）。',
    highlights: [
      '26 字母全覆盖，不占用分号键，声母 zh→V、ch→I、sh→U。',
      '中排高频韵母集中（D=ai、F=en、G=eng、H=ang、J=an），右手负荷更均衡。',
      '常见难点提醒：ing 在 K（与 uai 同键），iao 在 N，in 在 B，ie 在 P。'
    ],
    mnemonics: [
      { row: '上排 Q–P', text: 'Q(iu) W(ei) E(e) R(uan/er) T(üe) Y(un) U(u/sh) I(i/ch) O(o/uo) P(ie)' },
      { row: '中排 A–L', text: 'A(a) S(ong/iong) D(ai) F(en) G(eng) H(ang) J(an) K(uai/ing) L(iang/uang)' },
      { row: '下排 Z–M', text: 'Z(ou) X(ia/ua) C(ao) V(ü/ui/zh) B(in) N(iao) M(ian)' }
    ]
  },
  ms: {
    pageTitle: '微软双拼键位表与记忆口诀 - 双拼诊所',
    description:
      '微软双拼（Windows 系统内置）完整 27 键键位对照表、分号键 ing 与零声母 O 引导规则详解，附分排记忆口诀与在线直接练习入口。',
    keywords: '微软双拼,微软双拼键位表,微软双拼零声母,Windows双拼,微软双拼口诀',
    tagline: 'Windows 与 macOS 系统原生内置方案，适合追求系统默认开箱即用、不装第三方输入法的用户。',
    zeroRuleSummary: '零声母采用「固定 O 引导」：首键固定敲 O，第二键敲对应韵母键（如 a→oa、an→oj、ang→oh、er→or）。',
    highlights: [
      '27 键布局，将高频韵母 ing 独立分配在分号键（;）上，减少字母键拥挤。',
      '注意 ü 与 üe 分离：单韵母 ü(v) 在 Y 键（如 lv→ly），n/l 的 üe 在 V 键（lve→lv），j/q/x/y 后的 ue 在 T 键（xue→xt）。',
      '所有零声母统一 O + 韵母键，规则高度一致，无需区分音节长度。'
    ],
    mnemonics: [
      { row: '上排 Q–P', text: 'Q(iu) W(ia/ua) E(e) R(uan/er) T(ue) Y(ü/uai) U(u/sh) I(i/ch) O(o/uo) P(un)' },
      { row: '中排 A–;', text: 'A(a) S(ong/iong) D(iang/uang) F(en) G(eng) H(ang) J(an) K(ao) L(ai) ;(ing)' },
      { row: '下排 Z–M', text: 'Z(ei) X(ie) C(iao) V(ui/üe/zh) B(ou) N(in) M(ian)' }
    ]
  },
  sogou: {
    pageTitle: '搜狗双拼键位表与记忆口诀 - 双拼诊所',
    description:
      '搜狗双拼完整 27 键键位表、分号键 ing、零声母 O 引导规则与记忆口诀，对比微软双拼细节差异并支持一键跳转搜狗双拼练习。',
    keywords: '搜狗双拼,搜狗双拼键位表,搜狗双拼口诀,搜狗双拼零声母,双拼对比',
    tagline: '在微软双拼基础上微调 ü/üe 键位的主流 27 键方案，生态词库与桌面输入兼容度高。',
    zeroRuleSummary: '零声母采用「固定 O 引导」：首键固定敲 O，第二键敲对应韵母键（如 a→oa、an→oj、ang→oh、eng→og）。',
    highlights: [
      '整体键位与微软双拼高度一致，同样使用分号键（;）输入 ing。',
      '关键区别：单韵母 ü(v) 回到 V 键（lv→lv），n/l 的 üe 与 ue 合并在 T 键（lve→lt）。',
      '从微软双拼或自然码迁移到搜狗双拼时，只需重点适应 ; 键与零声母 O 引导。'
    ],
    mnemonics: [
      { row: '上排 Q–P', text: 'Q(iu) W(ia/ua) E(e) R(uan/er) T(ue/üe) Y(uai) U(u/sh) I(i/ch) O(o/uo) P(un)' },
      { row: '中排 A–;', text: 'A(a) S(ong/iong) D(iang/uang) F(en) G(eng) H(ang) J(an) K(ao) L(ai) ;(ing)' },
      { row: '下排 Z–M', text: 'Z(ei) X(ie) C(iao) V(ü/ui/zh) B(ou) N(in) M(ian)' }
    ]
  },
  abc: {
    pageTitle: '智能 ABC 双拼键位表与记忆口诀 - 双拼诊所',
    description:
      '智能 ABC 双拼完整 26 键键位表、A/E/V 翘舌声母映射、零声母 O 引导规则与记忆口诀，支持在线切换智能 ABC 方案直接练习。',
    keywords: '智能ABC双拼,智能ABC键位表,智能ABC双拼口诀,双拼方案',
    tagline: '经典的 26 键传统双拼方案，翘舌声母映射与主流 V/I/U 派系不同，老牌用户众多。',
    zeroRuleSummary: '零声母采用「固定 O 引导」：首键固定敲 O，第二键敲对应韵母键（如 a→oa、an→oj、ang→oh、er→or）。',
    highlights: [
      '翘舌声母映射独具一格：zh→A、ch→E、sh→V（而非常见的 V/I/U）。',
      '纯 26 字母键位，无需分号键，ing 位于 Y 键，ian 位于 W 键。',
      '部分复韵母共用键位需留意：C 键同时承载 in 与 uai，M 键承载 ui 与 üe。'
    ],
    mnemonics: [
      { row: '上排 Q–P', text: 'Q(ei) W(ian) E(e/ch) R(iu/er) T(iang/uang) Y(ing) U(u) I(i) O(o/uo) P(uan)' },
      { row: '中排 A–L', text: 'A(a/zh) S(ong/iong) D(ia/ua) F(en) G(eng) H(ang) J(an) K(ao) L(ai)' },
      { row: '下排 Z–M', text: 'Z(iao) X(ie) C(in/uai) V(ü/sh) B(ou) N(un) M(ui/üe)' }
    ]
  }
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getZeroRuleLabel(scheme: ShuangpinScheme): string {
  return scheme.zeroInitialMode === 'fixed_o' ? 'O + 韵母键' : '双写 / 首尾键';
}

function getIngKey(scheme: ShuangpinScheme): string {
  return (scheme.finals.ing || '-').toUpperCase();
}

function getRetroflexSummary(scheme: ShuangpinScheme): string {
  return `zh→${scheme.initials.zh.toUpperCase()} · ch→${scheme.initials.ch.toUpperCase()} · sh→${scheme.initials.sh.toUpperCase()}`;
}

const SHARED_OLED_CSS = `
:root,
[data-theme="dark"] {
  color-scheme: dark;
  --bg-oled: #121210;
  --bg-card: #1A1A17;
  --bg-key: #23221E;
  --bg-th: #161613;
  --ink-primary: #ECE9E2;
  --ink-secondary: #B8B3A8;
  --ink-muted: #9E998E;
  --accent: #6E94CC;
  --accent-hover: #83A5D6;
  --ink-btn-text: #121210;
  --line-hair: #2F2E28;
  --line-strong: rgba(236, 233, 226, 0.28);
  --vermilion: #DF6B5B;
  --vermilion-soft: rgba(223, 107, 91, 0.15);
  --font-serif: "Songti SC", "Noto Serif SC", "Source Han Serif SC", Georgia, serif;
  --font-sans: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
[data-theme="light"] {
  color-scheme: light;
  --bg-oled: #F7F5F0;
  --bg-card: #FFFEFC;
  --bg-key: #F1EEE7;
  --bg-th: #F1EEE7;
  --ink-primary: #1E1D1A;
  --ink-secondary: #524F49;
  --ink-muted: #68645C;
  --accent: #2B4C7E;
  --accent-hover: #223D66;
  --ink-btn-text: #FFFEFC;
  --line-hair: #E5E0D6;
  --line-strong: rgba(30, 29, 26, 0.28);
  --vermilion: #B84233;
  --vermilion-soft: rgba(184, 66, 51, 0.10);
}
* { box-sizing: border-box; margin: 0; padding: 0; scrollbar-width: thin; scrollbar-color: var(--line-hair) transparent; }
html, body {
  min-height: 100%;
  background: var(--bg-oled);
  color: var(--ink-primary);
  font-family: var(--font-sans);
  font-size: 15px;
  line-height: 1.7;
  -webkit-font-smoothing: antialiased;
}
a { color: inherit; text-decoration: none; }
.seo-shell {
  width: 100%;
  max-width: 1160px;
  margin: 0 auto;
  padding: 0 clamp(16px, 3vw, 32px) 56px;
}
.seo-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 18px 0 14px;
  border-bottom: 1px solid var(--line-strong);
}
.seo-brand {
  font-family: var(--font-serif);
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 0.08em;
}
.seo-brand span {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 400;
  color: var(--ink-muted);
  margin-left: 8px;
  letter-spacing: 0.06em;
}
.seo-nav {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
  font-size: 13px;
  color: var(--ink-secondary);
}
.seo-nav a {
  padding-bottom: 2px;
  border-bottom: 1px solid transparent;
  transition: color 0.16s ease, border-color 0.16s ease;
}
.seo-nav a:hover, .seo-nav a.active {
  color: var(--ink-primary);
  border-bottom-color: var(--accent);
}
.seo-theme-btn {
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 1px solid var(--line-hair);
  color: var(--ink-secondary);
  cursor: pointer;
  border-radius: 10px;
  transition: color 0.16s ease, border-color 0.16s ease, background-color 0.16s ease;
}
.seo-theme-btn:hover {
  color: var(--ink-primary);
  border-color: var(--line-strong);
  background: var(--bg-card);
}
.seo-theme-btn svg {
  width: 15px;
  height: 15px;
  stroke: currentColor;
  stroke-width: 1.5;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
[data-theme="dark"] .seo-ico-moon { display: none; }
[data-theme="light"] .seo-ico-sun { display: none; }
.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 22px;
  font-size: 12px;
  color: var(--ink-muted);
}
.breadcrumb a:hover { color: var(--ink-primary); }
.hero {
  padding: 20px 0 26px;
  border-bottom: 1px solid var(--line-hair);
}
.hero-kicker {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ink-muted);
  margin-bottom: 10px;
}
.hero h1 {
  font-family: var(--font-serif);
  font-size: clamp(26px, 4vw, 36px);
  font-weight: 700;
  line-height: 1.28;
  letter-spacing: 0.02em;
  margin-bottom: 12px;
}
.hero-lead {
  font-size: 15px;
  color: var(--ink-secondary);
  max-width: 780px;
}
.badge-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 16px;
}
.badge {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--ink-secondary);
  border: 1px solid var(--line-hair);
  background: var(--bg-card);
  padding: 3px 10px;
}
.section {
  padding: 30px 0;
  border-bottom: 1px solid var(--line-hair);
}
.section h2 {
  font-family: var(--font-serif);
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.03em;
  margin-bottom: 14px;
}
.section p {
  color: var(--ink-secondary);
  margin-bottom: 12px;
}
.section p:last-child { margin-bottom: 0; }
.table-wrap {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--line-hair);
  border-radius: 16px;
  background: var(--bg-card);
  margin-top: 14px;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
  text-align: left;
}
th, td {
  padding: 11px 14px;
  border-bottom: 1px solid var(--line-hair);
  vertical-align: top;
}
th {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--ink-muted);
  background: var(--bg-th);
  white-space: nowrap;
}
.table-footnote {
  margin-top: 10px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--ink-muted);
}
tr:last-child td { border-bottom: none; }
code, .mono {
  font-family: var(--font-mono);
  font-size: 13px;
  color: var(--ink-primary);
}
.sh-tag {
  display: inline-block;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--vermilion);
  background: var(--vermilion-soft);
  padding: 1px 6px;
}
.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 14px;
  margin-top: 16px;
}
@media (min-width: 760px) {
  .cards-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .cards-grid .card:nth-child(1),
  .cards-grid .card:nth-child(2) {
    grid-column: span 3;
  }
  .cards-grid .card:nth-child(n+3) {
    grid-column: span 2;
  }
}
.card {
  background: var(--bg-card);
  border: 1px solid var(--line-hair);
  border-radius: 16px;
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
}
.card h3 {
  font-family: var(--font-serif);
  font-size: 17px;
  font-weight: 700;
}
.card-meta {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--ink-muted);
}
.card-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 10px;
  border-top: 1px solid var(--line-hair);
  font-size: 13px;
}
.card-action-btn {
  display: inline-flex;
  align-items: center;
  padding: 5px 12px;
  border: 1px solid var(--line-strong);
  border-radius: 10px;
  color: var(--ink-primary);
  font-size: 12.5px;
  font-weight: 600;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}
.card-action-btn:hover {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--ink-btn-text);
}
.link-underline {
  color: var(--ink-primary);
  text-decoration: underline;
  text-underline-offset: 4px;
}
.link-muted {
  color: var(--ink-secondary);
}
.link-muted:hover { color: var(--ink-primary); }
.kb-wrap {
  margin-top: 16px;
  padding: 18px;
  background: var(--bg-card);
  border: 1px solid var(--line-hair);
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.kb-row {
  display: flex;
  justify-content: center;
  gap: 6px;
}
.kb-key {
  flex: 1 1 0;
  max-width: 92px;
  min-width: 0;
  min-height: 58px;
  background: var(--bg-key);
  border: 1px solid var(--line-hair);
  border-radius: 10px;
  padding: 6px 6px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.kb-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px;
}
.kb-letter {
  font-family: var(--font-mono);
  font-size: 14px;
  font-weight: 700;
  color: var(--ink-primary);
}
.kb-sh {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--vermilion);
}
.kb-sub {
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.3;
  color: var(--ink-secondary);
  word-break: break-word;
}
.steps-3 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin-top: 14px;
}
.step-card {
  background: var(--bg-card);
  border: 1px solid var(--line-hair);
  border-radius: 16px;
  padding: 16px 18px;
}
.step-num {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--ink-muted);
  margin-bottom: 4px;
}
.step-card h3 {
  font-family: var(--font-serif);
  font-size: 16px;
  font-weight: 700;
  margin-bottom: 6px;
}
.step-card p {
  font-size: 13.5px;
  color: var(--ink-secondary);
  margin-bottom: 0;
}
.group-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 12px;
  margin-top: 14px;
}
.group-card {
  background: var(--bg-card);
  border: 1px solid var(--line-hair);
  border-radius: 16px;
  padding: 16px 18px;
}
.group-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-primary);
  margin-bottom: 10px;
}
.pill-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.key-pill {
  font-family: var(--font-mono);
  font-size: 12px;
  padding: 3px 8px;
  border: 1px solid var(--line-hair);
  background: var(--bg-key);
  color: var(--ink-secondary);
}
.key-pill strong {
  color: var(--ink-primary);
  margin-left: 3px;
}
.fold-box {
  margin-top: 24px;
  border: 1px solid var(--line-hair);
  border-radius: 16px;
  background: var(--bg-card);
}
.fold-summary {
  padding: 13px 16px;
  cursor: pointer;
  font-size: 13.5px;
  color: var(--ink-secondary);
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.fold-summary::-webkit-details-marker { display: none; }
.fold-summary:hover { color: var(--ink-primary); }
.fold-body {
  padding: 0 16px 16px;
  border-top: 1px solid var(--line-hair);
}
.list-clean {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
}
.list-clean li {
  padding-left: 14px;
  border-left: 2px solid var(--line-hair);
  color: var(--ink-secondary);
}
.list-clean li strong {
  color: var(--ink-primary);
  font-weight: 600;
}
.cta-box {
  margin-top: 32px;
  padding: 26px 24px;
  border: 1px solid var(--line-hair);
  border-radius: 16px;
  background: var(--bg-card);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
}
.cta-title {
  font-family: var(--font-serif);
  font-size: 18px;
  font-weight: 700;
  margin-bottom: 4px;
}
.cta-desc {
  font-size: 13px;
  color: var(--ink-secondary);
}
.cta-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 11px 22px;
  background: var(--accent);
  color: var(--ink-btn-text);
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.03em;
  white-space: nowrap;
  transition: background-color 0.16s ease;
}
.cta-btn:hover { background: var(--accent-hover); opacity: 1; }
.cta-sub-links {
  margin-top: 16px;
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 13px;
  color: var(--ink-secondary);
}
.seo-footer {
  margin-top: 36px;
  padding-top: 18px;
  border-top: 1px solid var(--line-hair);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--ink-muted);
}
.seo-footer-links {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.seo-footer-links a:hover { color: var(--ink-primary); }
@media (max-width: 640px) {
  .kb-wrap { padding: 10px 6px; gap: 5px; }
  .kb-row { gap: 3px; }
  .kb-key { min-height: 50px; padding: 4px 3px; }
  .kb-letter { font-size: 12px; }
  .kb-sub { font-size: 9.5px; }
  th, td { padding: 9px 10px; font-size: 12.5px; }
}
`;

interface PageLayoutOptions {
  title: string;
  description: string;
  keywords: string;
  canonicalPath: string;
  activeNav: 'guide' | 'tips';
  jsonLd: Record<string, unknown>[];
  bodyHtml: string;
}

function renderHtmlDocument(opts: PageLayoutOptions): string {
  const canonicalUrl = `${SITE_ORIGIN}${opts.canonicalPath}`;
  const ogImage = `${SITE_ORIGIN}/og-cover.svg`;
  const jsonLdScript = JSON.stringify(opts.jsonLd, null, 2).replace(/<\/script>/gi, '<\\/script>');
  const schemes = listSchemes();

  const footerSchemeLinks = schemes
    .map(
      (s) =>
        `<a href="/guide/${getSchemeSlug(s.id)}/">${escapeHtml(s.name)}键位表</a>`
    )
    .join('');

  return `<!doctype html>
<html lang="zh-CN" data-theme="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>${escapeHtml(opts.title)}</title>
    <meta name="description" content="${escapeHtml(opts.description)}" />
    <meta name="keywords" content="${escapeHtml(opts.keywords)}" />
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
    <meta name="theme-color" content="#121210" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta property="og:type" content="article" />
    <meta property="og:locale" content="zh_CN" />
    <meta property="og:site_name" content="双拼诊所 · Shuangpin Pulse" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtml(opts.title)}" />
    <meta property="og:description" content="${escapeHtml(opts.description)}" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(opts.title)}" />
    <meta name="twitter:description" content="${escapeHtml(opts.description)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
    <script type="application/ld+json">
${jsonLdScript}
    </script>
    <script>
      try {
        var raw = localStorage.getItem('shuangpin_pulse_prefs_v1');
        var t = raw ? JSON.parse(raw).theme : localStorage.getItem('shuangpin_seo_theme');
        if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
      } catch (e) {}
    </script>
    <style>${SHARED_OLED_CSS}</style>
  </head>
  <body>
    <div class="seo-shell">
      <header class="seo-header">
        <a href="/" class="seo-brand">双拼诊所<span>SHUANGPIN PULSE</span></a>
        <nav class="seo-nav" aria-label="站内导航">
          <a href="/">在线练习</a>
          <a href="/guide/"${opts.activeNav === 'guide' ? ' class="active"' : ''}>双拼键位表</a>
          <a href="/tips/"${opts.activeNav === 'tips' ? ' class="active"' : ''}>提速指南</a>
          <a href="/?mode=clinical">60s 压测</a>
          <button type="button" id="seo-theme-toggle" class="seo-theme-btn" title="切换白刊/墨刊主题" aria-label="切换白刊/墨刊主题">
            <svg class="seo-ico-sun" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="4.5" />
              <path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77" />
            </svg>
            <svg class="seo-ico-moon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
            </svg>
          </button>
        </nav>
      </header>
      <script>
        (function(){
          var btn = document.getElementById('seo-theme-toggle');
          if (!btn) return;
          btn.addEventListener('click', function(){
            var cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
            var next = cur === 'light' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', next);
            try {
              localStorage.setItem('shuangpin_seo_theme', next);
              var raw = localStorage.getItem('shuangpin_pulse_prefs_v1');
              if (raw) {
                var p = JSON.parse(raw);
                p.theme = next;
                localStorage.setItem('shuangpin_pulse_prefs_v1', JSON.stringify(p));
              }
            } catch (e) {}
          });
        })();
      </script>
      <main>
${opts.bodyHtml}
      </main>
      <footer class="seo-footer">
        <span>© 双拼诊所 · 零幻觉双拼诊断与 AI 靶向训练</span>
        <div class="seo-footer-links">
          <a href="/">返回练习首页</a>
          <a href="/guide/">键位表大全</a>
          ${footerSchemeLinks}
          <a href="/tips/">提速指南</a>
        </div>
        <div class="seo-footer-links" style="width:100%">
          <span>故障与反馈：QQ ${escapeHtml(CONTACT_INFO.qq)}</span>
          <a href="mailto:${escapeHtml(CONTACT_INFO.email)}">${escapeHtml(CONTACT_INFO.email)}</a>
          <a href="${escapeHtml(CONTACT_INFO.githubIssuesUrl)}" target="_blank" rel="noopener noreferrer">GitHub Issues ↗</a>
        </div>
      </footer>
    </div>
  </body>
</html>
`;
}

function renderGuideOverviewPage(): StaticSeoPage {
  const schemes = listSchemes();
  const title = '双拼键位表大全与主流方案对比（自然码/小鹤/微软等） - 双拼诊所';
  const description =
    '汇总自然码、小鹤双拼、微软双拼、搜狗双拼与智能 ABC 五大主流双拼键位表，对比翘舌声母、分号键与零声母规则差异，提供各方案独立口诀与在线直接练习入口。';
  const keywords =
    '双拼键位表大全,双拼方案对比,自然码,小鹤双拼,微软双拼,搜狗双拼,智能ABC,零声母规则';

  const compareRows = schemes
    .map((s) => {
      const slug = getSchemeSlug(s.id);
      const keyCount = s.usesSemicolon ? '27 键（含 ;）' : '26 键';
      const zeroExample = s.zeroInitialMode === 'fixed_o' ? 'O+韵母（a→oa / ang→oh）' : '双写/首尾（a→aa / ang→ah）';
      return `<tr>
        <td><strong><a class="link-underline" href="/guide/${slug}/">${escapeHtml(s.name)}</a></strong></td>
        <td class="mono">${keyCount}</td>
        <td><span class="sh-tag">${escapeHtml(getRetroflexSummary(s))}</span></td>
        <td class="mono">${escapeHtml(zeroExample)}</td>
        <td class="mono">${escapeHtml(getIngKey(s))}</td>
        <td><a class="link-underline" href="/guide/${slug}/">看图 →</a></td>
      </tr>`;
    })
    .join('\n');

  const schemeCards = schemes
    .map((s) => {
      const slug = getSchemeSlug(s.id);
      const meta = SCHEME_GUIDE_META[s.id];
      return `<article class="card">
        <div>
          <div class="card-meta">${escapeHtml(s.englishName)} · ${s.usesSemicolon ? '27 键' : '26 键'}</div>
          <h3>${escapeHtml(s.name)}</h3>
          <p style="margin-top:6px;font-size:13.5px;color:var(--ink-secondary)">${escapeHtml(meta.tagline)}</p>
          <div class="badge-row" style="margin-top:10px">
            <span class="badge">${escapeHtml(getRetroflexSummary(s))}</span>
            <span class="badge">${escapeHtml(getZeroRuleLabel(s))}</span>
          </div>
        </div>
        <div class="card-actions">
          <a class="link-underline" href="/guide/${slug}/">看键位图 →</a>
          <a class="card-action-btn" href="/?scheme=${s.id}">直接开练 →</a>
        </div>
      </article>`;
    })
    .join('\n');

  const bodyHtml = `
        <nav class="breadcrumb" aria-label="面包屑导航">
          <a href="/">首页</a>
          <span aria-hidden="true">/</span>
          <span>双拼键位表大全</span>
        </nav>

        <section class="hero">
          <div class="hero-kicker">SHUANGPIN SCHEMES · 5 选 1</div>
          <h1>双拼键位表大全与主流方案对比</h1>
          <p class="hero-lead">双拼固定「两键打一个字」（声母 1 键 + 韵母 1 键）。新手首选纯 26 键的<a class="link-underline" href="/guide/xiaohe/">小鹤双拼</a>或<a class="link-underline" href="/guide/ziranma/">自然码</a>；追求系统原生免安装可选<a class="link-underline" href="/guide/microsoft/">微软双拼</a>。</p>
        </section>

        <section class="section">
          <h2>先选一个方案（点进去直接看键位图）</h2>
          <div class="cards-grid">
            ${schemeCards}
          </div>
        </section>

        <section class="section">
          <h2>5 套方案核心差异，一张表看清</h2>
          <p>所有方案的 20 个单字母声母（b/p/m/f 等）都保持全拼原位，唯一区别只有翘舌声母、分号键与零声母写法：</p>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>方案</th>
                  <th>键数</th>
                  <th>翘舌声母</th>
                  <th>零声母（无声母字）</th>
                  <th>ing 键</th>
                  <th>键位图</th>
                </tr>
              </thead>
              <tbody>
                ${compareRows}
              </tbody>
            </table>
          </div>
        </section>

        <div class="cta-box">
          <div>
            <div class="cta-title">选好方案，3 秒直接开打</div>
            <div class="cta-desc">不用死记硬背，首页可随时开启单字提示与键盘热力对照。</div>
          </div>
          <a class="cta-btn" href="/">返回首页开始练习 →</a>
        </div>`;

  const jsonLd: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      description,
      url: `${SITE_ORIGIN}/guide/`,
      inLanguage: 'zh-CN'
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '双拼诊所', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: '双拼键位表大全', item: `${SITE_ORIGIN}/guide/` }
      ]
    }
  ];

  return {
    route: '/guide',
    fileName: 'guide/index.html',
    html: renderHtmlDocument({
      title,
      description,
      keywords,
      canonicalPath: '/guide/',
      activeNav: 'guide',
      jsonLd,
      bodyHtml
    })
  };
}

function renderSchemeDetailPage(scheme: ShuangpinScheme): StaticSeoPage {
  const slug = getSchemeSlug(scheme.id);
  const meta = SCHEME_GUIDE_META[scheme.id];
  const rows = getKeyboardRows(scheme.usesSemicolon);
  const allKeys = rows.flat();

  const keyboardHtml = rows
    .map((row) => {
      const keysHtml = row
        .map((k) => {
          const info = scheme.keyLabels[k] || { sh: '', sub: '' };
          return `<div class="kb-key">
            <div class="kb-top">
              <span class="kb-letter">${escapeHtml(k.toUpperCase())}</span>
              ${info.sh ? `<span class="kb-sh">${escapeHtml(info.sh)}</span>` : ''}
            </div>
            <div class="kb-sub">${escapeHtml(info.sub || '—')}</div>
          </div>`;
        })
        .join('');
      return `<div class="kb-row">${keysHtml}</div>`;
    })
    .join('\n');

  const keyMappingRows = allKeys
    .map((k) => {
      const info = scheme.keyLabels[k] || { sh: '', sub: '' };
      const singleInitial =
        k === ';'
          ? '—'
          : ['a', 'e', 'i', 'o', 'u', 'v'].includes(k)
          ? '零/韵母占位'
          : k;
      const shLabel = info.sh ? `<span class="sh-tag">${escapeHtml(info.sh)}</span>` : '—';
      return `<tr>
        <td class="mono"><strong>${escapeHtml(k.toUpperCase())}</strong></td>
        <td class="mono">${escapeHtml(singleInitial)}</td>
        <td>${shLabel}</td>
        <td class="mono">${escapeHtml(info.sub || '—')}</td>
      </tr>`;
    })
    .join('\n');

  const zeroInitialRows = ZERO_INITIAL_SYLLABLES.map((py) => {
    const encoded = encodeSyllable(py, scheme);
    return `<tr>
      <td class="mono">${py}</td>
      <td class="mono"><strong>${escapeHtml(encoded?.code ?? '')}</strong></td>
      <td>${
        scheme.zeroInitialMode === 'fixed_o'
          ? `O + 韵母 ${escapeHtml((scheme.finals[py] || '').toUpperCase())}`
          : py.length === 1
          ? `单字母双写 ${py}${py}`
          : py.length === 2
          ? `双字母原样 ${py}`
          : `首字母 ${py[0]} + 韵母 ${escapeHtml((scheme.finals[py] || '').toUpperCase())}`
      }</td>
    </tr>`;
  }).join('\n');

  const mnemonicRows = meta.mnemonics
    .map(
      (m) => `<tr>
        <td class="mono" style="white-space:nowrap"><strong>${escapeHtml(m.row)}</strong></td>
        <td class="mono">${escapeHtml(m.text)}</td>
      </tr>`
    )
    .join('\n');

  const otherSchemeLinks = listSchemes()
    .filter((s) => s.id !== scheme.id)
    .map(
      (s) =>
        `<a class="link-muted" href="/guide/${getSchemeSlug(s.id)}/">${escapeHtml(s.name)}键位表</a>`
    )
    .join('');

  const shuangCode = encodeSyllable('shuang', scheme)?.code ?? '';
  const zeroExamples = ['a', 'an', 'ang']
    .map((py) => `${py}→${encodeSyllable(py, scheme)?.code ?? ''}`)
    .join(' · ');

  const renderFinalGroup = (finals: Array<{ key: string; label?: string }>) =>
    finals
      .map(({ key, label }) => {
        const mapped = (scheme.finals[key] || '—').toUpperCase();
        return `<span class="key-pill">${escapeHtml(label || key)}<strong>${escapeHtml(mapped)}</strong></span>`;
      })
      .join('');

  const nasalPills = renderFinalGroup([
    { key: 'an' },
    { key: 'ang' },
    { key: 'en' },
    { key: 'eng' },
    { key: 'in' },
    { key: 'ing' },
    { key: 'un' },
    { key: 'ong' }
  ]);
  const commonPills = renderFinalGroup([
    { key: 'ai' },
    { key: 'ei' },
    { key: 'ao' },
    { key: 'ou' },
    { key: 'ui' },
    { key: 'iu' },
    { key: 'ie' },
    { key: 'ue', label: 'üe' },
    { key: 'er' }
  ]);
  const medialPills = renderFinalGroup([
    { key: 'ia' },
    { key: 'ua' },
    { key: 'iao' },
    { key: 'ian' },
    { key: 'uan' },
    { key: 'uai' },
    { key: 'iang' },
    { key: 'uang' },
    { key: 'iong' }
  ]);

  const bodyHtml = `
        <nav class="breadcrumb" aria-label="面包屑导航">
          <a href="/">首页</a>
          <span aria-hidden="true">/</span>
          <a href="/guide/">双拼键位表大全</a>
          <span aria-hidden="true">/</span>
          <span>${escapeHtml(scheme.name)}</span>
        </nav>

        <section class="hero">
          <div class="hero-kicker">${escapeHtml(scheme.englishName)} · ${scheme.usesSemicolon ? '27 键' : '26 键'}</div>
          <h1>${escapeHtml(scheme.name)}键位表与记忆口诀</h1>
          <p class="hero-lead">${escapeHtml(meta.tagline)}</p>
          <div class="badge-row">
            ${scheme.previewBadges.map((b) => `<span class="badge">${escapeHtml(b)}</span>`).join('')}
          </div>
          <div class="cta-sub-links" style="margin-top:18px">
            <a class="cta-btn" href="/?scheme=${scheme.id}">用「${escapeHtml(scheme.name)}」直接开练 →</a>
          </div>
        </section>

        <section class="section">
          <h2>30 秒看懂规则（只记 3 件事）</h2>
          <div class="steps-3">
            <div class="step-card">
              <div class="step-num">01 / 两键一字</div>
              <h3>声母 1 键 + 韵母 1 键</h3>
              <p>每个汉字固定只敲两下。例如「双」(shuang) = <code>${escapeHtml((scheme.initials.sh || '').toUpperCase())}</code>(sh) + <code>${escapeHtml((scheme.finals.uang || '').toUpperCase())}</code>(uang) → <strong>${escapeHtml(shuangCode)}</strong>。</p>
            </div>
            <div class="step-card">
              <div class="step-num">02 / 声母几乎不用背</div>
              <h3>翘舌只记这 3 个键</h3>
              <p><span class="sh-tag">${escapeHtml(getRetroflexSummary(scheme))}</span>。其余 20 个单字母声母（b/p/m/f 等）与全拼完全一致。</p>
            </div>
            <div class="step-card">
              <div class="step-num">03 / 没声母的字</div>
              <h3>${escapeHtml(getZeroRuleLabel(scheme))}</h3>
              <p>${escapeHtml(meta.zeroRuleSummary)} 示例：<code>${escapeHtml(zeroExamples)}</code>。</p>
            </div>
          </div>
        </section>

        <section class="section">
          <h2>${escapeHtml(scheme.name)}完整键位图</h2>
          <p>左上角为键盘按键，右上角朱红色为翘舌声母，底部为对应韵母。</p>
          <div class="kb-wrap" aria-label="${escapeHtml(scheme.name)}键盘分布图">
            ${keyboardHtml}
          </div>
        </section>

        <section class="section">
          <h2>高频韵母分组速查</h2>
          <p>单韵母 <code>a / o / e / i / u</code> 都在原字母键上，日常只需要熟悉下面 3 组复韵母：</p>
          <div class="group-grid">
            <div class="group-card">
              <div class="group-title">前后鼻音</div>
              <div class="pill-wrap">${nasalPills}</div>
            </div>
            <div class="group-card">
              <div class="group-title">常见复韵母</div>
              <div class="pill-wrap">${commonPills}</div>
            </div>
            <div class="group-card">
              <div class="group-title">三拼介音</div>
              <div class="pill-wrap">${medialPills}</div>
            </div>
          </div>
          <div class="table-wrap" style="margin-top:14px">
            <table>
              <tbody>
                ${mnemonicRows}
              </tbody>
            </table>
          </div>
          <ul class="list-clean">
            ${meta.highlights.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
          </ul>

          <details class="fold-box">
            <summary class="fold-summary">
              <span>展开完整逐键明细与 12 零声母全表（查冷门字时再看）</span>
              <span class="mono">+</span>
            </summary>
            <div class="fold-body">
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>按键</th>
                      <th>单字母声母</th>
                      <th>翘舌声母</th>
                      <th>承载韵母</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${keyMappingRows}
                  </tbody>
                </table>
              </div>
              <div class="table-wrap" style="margin-top:14px">
                <table>
                  <thead>
                    <tr>
                      <th>零声母拼音</th>
                      <th>${escapeHtml(scheme.name)}编码</th>
                      <th>构码说明</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${zeroInitialRows}
                  </tbody>
                </table>
              </div>
            </div>
          </details>
        </section>

        <div class="cta-sub-links">
          <a class="link-underline" href="/guide/">← 返回双拼键位表大全</a>
          <a class="link-underline" href="/tips/">查看提速与纠错指南</a>
          ${otherSchemeLinks}
        </div>`;

  const jsonLd: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: meta.pageTitle,
      description: meta.description,
      url: `${SITE_ORIGIN}/guide/${slug}/`,
      inLanguage: 'zh-CN',
      author: { '@type': 'Organization', name: '双拼诊所 · Shuangpin Pulse' }
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '双拼诊所', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: '双拼键位表大全', item: `${SITE_ORIGIN}/guide/` },
        { '@type': 'ListItem', position: 3, name: scheme.name, item: `${SITE_ORIGIN}/guide/${slug}/` }
      ]
    }
  ];

  return {
    route: `/guide/${slug}`,
    fileName: `guide/${slug}/index.html`,
    html: renderHtmlDocument({
      title: meta.pageTitle,
      description: meta.description,
      keywords: meta.keywords,
      canonicalPath: `/guide/${slug}/`,
      activeNav: 'guide',
      jsonLd,
      bodyHtml
    })
  };
}

function renderTipsPage(): StaticSeoPage {
  const title = '双拼提速指南：前后鼻音/平翘舌纠错与 60 秒打字测速玩法 - 双拼诊所';
  const description =
    '双拼提速与纠错实战指南：详解双拼前后鼻音练习、平翘舌易错字诊断、9 维盲区精准归因，以及 60 秒在线打字测速与周度稳健榜玩法。';
  const keywords =
    '双拼前后鼻音练习,平翘舌易错,双拼提速,60秒打字测速,双拼盲区诊断,周度稳健榜';

  const bodyHtml = `
        <nav class="breadcrumb" aria-label="面包屑导航">
          <a href="/">首页</a>
          <span aria-hidden="true">/</span>
          <span>双拼提速指南</span>
        </nav>

        <section class="hero">
          <div class="hero-kicker">SHUANGPIN TRAINING & DIAGNOSTICS GUIDE</div>
          <h1>双拼提速指南：前后鼻音纠错与 60 秒打字测速玩法</h1>
          <p class="hero-lead">学会双拼键位只是第一步，真正拉开打字速度差距的是「零犹豫的条件反射」。本指南拆解双拼诊所的 9 维盲区诊断逻辑、前后鼻音与平翘舌易错攻坚方法，以及 60 秒临床压测与周度稳健榜玩法。</p>
        </section>

        <section class="section">
          <h2>9 维盲区诊断：精准区分发音瓶颈与指法惯性</h2>
          <p>很多学习者打错字时只知道“卡住了”，却分不清究竟是普通话读音记混，还是手指物理误触。双拼诊所完全在浏览器本地实时计算错因，不依赖外部 AI 即可完成诊断：</p>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>诊断维度</th>
                  <th>常见诱因</th>
                  <th>诊所应对机制</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>前后鼻音混淆</strong></td>
                  <td>in/ing、en/eng、an/ang 混打（如「民/明」「陈/成」）</td>
                  <td>错字即刻触发标准普通话纠音，并标红对照鼻音韵母键位</td>
                </tr>
                <tr>
                  <td><strong>平翘舌混淆</strong></td>
                  <td>z/c/s 与 zh/ch/sh 混打（如「资/知」「四/是」）</td>
                  <td>顶栏「专项训练 → 平翘舌」一键切入，高密度强化对比词组</td>
                </tr>
                <tr>
                  <td><strong>n/l 与 f/h 混淆</strong></td>
                  <td>方言区常见的声母交替误触（如「南/蓝」「发/花」）</td>
                  <td>本地语音家族归因，单独统计错率并写入个人病历库</td>
                </tr>
                <tr>
                  <td><strong>韵母盲区与零声母遗忘</strong></td>
                  <td>复合韵母（iao/iang/uang/üe）或「啊/安/昂」零声母反应慢</td>
                  <td>键位热力图以朱红/琥珀色实时标出高错键与慢速键</td>
                </tr>
                <tr>
                  <td><strong>相邻键手滑、倒序与全拼干扰</strong></td>
                  <td>键盘物理邻键误触、左右手抢跑倒序或惯性按出全拼首字母</td>
                  <td>记录逐字起手延迟与键间耗时，避免误把物理手滑当成发音不会</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="table-footnote">注：上表按训练处方将 9 个独立诊断维度归并为 5 类展示——语音基础含 3 维（前后鼻音、平翘舌、n/l 与 f/h），映射记忆含 2 维（方案韵母盲区、零声母规则遗忘），习惯与物理指法含 4 维（全拼习惯干扰、跨方案键位干扰、相邻键物理误触、抢键倒序顺拐）。</p>
        </section>

        <section class="section">
          <h2>双拼前后鼻音练习与平翘舌易错字攻坚</h2>
          <ul class="list-clean">
            <li><strong>先用专项训练营摸底</strong>：在首页顶栏选择「前后鼻音」「平翘舌」「n/l &amp; f/h」或「综合摸底」，每篇短文均经过韵母/声母高密度配比，快速暴露真实盲区。</li>
            <li><strong>开启即时纠音形成音形绑定</strong>：遇到生僻字或多音字（系统对多音字采用宽容判定，任意合法读音皆可过），错字上方会保留带声调拼音与双拼码对照，配合两遍标准普通话读音，边打边纠。</li>
            <li><strong>用错词本与 AI 靶向特训闭环</strong>：把日常常错的词组收录进「错词」，再点击「靶向特训」，系统会根据你的 9 维病历自动生成专属巩固短文。</li>
          </ul>
        </section>

        <section class="section">
          <h2>双拼提速三阶段：从看表到稳定盲打</h2>
          <ul class="list-clean">
            <li><strong>阶段一（熟悉期，0–25 字/分）</strong>：底部控制条开启「首字提示」或「全显提示」，重点打通声韵母双键节奏，不追求盲目抢快。</li>
            <li><strong>阶段二（脱表期，25–50 字/分）</strong>：切换为「仅错字提示（隐藏提示）」，对照键盘热力图找出单键耗时超过平均值的韵母键，集中消除停顿。</li>
            <li><strong>阶段三（稳态期，50+ 字/分）</strong>：维持 95% 以上准确率，借助「长期记忆」间隔复习系统消灭顽固错字，彻底摆脱全拼肌肉习惯。</li>
          </ul>
        </section>

        <section class="section">
          <h2>60 秒在线打字测速与周度稳健榜玩法</h2>
          <p>在顶栏切换到「60s 压测」，即可进入标准化在线双拼测速模式：</p>
          <ul class="list-clean">
            <li><strong>首键自动计时</strong>：载入全域稳健基准语料后，从你敲下第一个字母开始精确倒计时 60 秒，实时显示速度（字/分）与准确率。</li>
            <li><strong>准确率 ≥ 90% 计入周度稳健榜</strong>：相比单纯拼手速，稳健榜更看重高准确率下的有效输出；游客也可直接完成 60 秒压测，若成绩达标可在 15 分钟内通过邮箱验证码认领上榜。</li>
            <li><strong>支持五大主流双拼方案</strong>：无论是 <a class="link-underline" href="/guide/ziranma/">自然码</a>、<a class="link-underline" href="/guide/xiaohe/">小鹤双拼</a>、<a class="link-underline" href="/guide/microsoft/">微软双拼</a>、<a class="link-underline" href="/guide/sogou/">搜狗双拼</a> 还是 <a class="link-underline" href="/guide/abc/">智能 ABC</a>，均可同台分榜竞技。</li>
          </ul>
        </section>

        <div class="cta-box">
          <div>
            <div class="cta-title">理论看完了，立刻测一轮 60 秒手感</div>
            <div class="cta-desc">3 秒开打，无需注册；也可先查阅各方案完整键位表。</div>
          </div>
          <a class="cta-btn" href="/">返回首页开始练习 →</a>
        </div>

        <div class="cta-sub-links">
          <a class="link-underline" href="/?mode=clinical">直接进入 60s 压测 →</a>
          <a class="link-underline" href="/guide/">查阅五大双拼方案键位表大全 →</a>
        </div>`;

  const jsonLd: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: title,
      description,
      url: `${SITE_ORIGIN}/tips/`,
      inLanguage: 'zh-CN',
      author: { '@type': 'Organization', name: '双拼诊所 · Shuangpin Pulse' }
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '双拼诊所', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: '双拼提速指南', item: `${SITE_ORIGIN}/tips/` }
      ]
    }
  ];

  return {
    route: '/tips',
    fileName: 'tips/index.html',
    html: renderHtmlDocument({
      title,
      description,
      keywords,
      canonicalPath: '/tips/',
      activeNav: 'tips',
      jsonLd,
      bodyHtml
    })
  };
}

export function buildAllSeoPages(): StaticSeoPage[] {
  const schemes = listSchemes();
  return [
    renderGuideOverviewPage(),
    ...schemes.map((scheme) => renderSchemeDetailPage(scheme)),
    renderTipsPage()
  ];
}
