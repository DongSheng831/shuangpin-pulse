import {
  ALL_DIAG_DIMS,
  computeDecayedWeight,
  getDimensionMeta,
  type DiagDimensionKey
} from '../diagnosis/diagnoser';
import type { SessionKineticsSummary } from '../diagnosis/kinetics';
import { getCombinedDiagStats } from '../memory/db';
import type { UserArchive } from '../memory/types';
import type { ShuangpinScheme } from '../schemes/types';

export interface SessionErrorSample {
  char: string;
  expectedCode: string;
  typedCode: string;
  pinyin: string;
  rootCause: DiagDimensionKey;
  rootCauseName: string;
}

export interface TopRootCauseItem {
  dimension: DiagDimensionKey;
  name: string;
  category: string;
  sessionHits: number;
  decayedWeight: number;
  examples: string[];
}

export interface DiagnosisTelemetryPayload {
  schemeId: string;
  schemeName: string;
  wpm: number;
  acc: number;
  charCount: number;
  wrongCount: number;
  kinetics: SessionKineticsSummary;
  topRootCauses: TopRootCauseItem[];
  errorSamples: SessionErrorSample[];
  weakFinals: string[];
}

export function buildDiagnosisTelemetry(args: {
  archive: UserArchive;
  scheme: ShuangpinScheme;
  wpm: number;
  acc: number;
  charCount: number;
  wrongCount: number;
  kinetics: SessionKineticsSummary;
  errorSamples: SessionErrorSample[];
  now?: number;
}): DiagnosisTelemetryPayload {
  const {
    archive,
    scheme,
    wpm,
    acc,
    charCount,
    wrongCount,
    kinetics,
    errorSamples,
    now = Date.now()
  } = args;

  const combined = getCombinedDiagStats(archive, scheme.id);
  const meta = getDimensionMeta(scheme);

  const sessionHitMap = new Map<DiagDimensionKey, number>();
  for (const s of errorSamples) {
    sessionHitMap.set(s.rootCause, (sessionHitMap.get(s.rootCause) || 0) + 1);
  }

  const ranked = ALL_DIAG_DIMS.map((dim) => {
    const bucket = combined[dim];
    const sessionHits = sessionHitMap.get(dim) || 0;
    const decayed = computeDecayedWeight(bucket, now);
    const score = sessionHits * 3 + decayed;
    return {
      dimension: dim,
      name: meta[dim].name,
      category: meta[dim].category,
      sessionHits,
      decayedWeight: decayed,
      score,
      examples: (bucket?.examples || []).slice(0, 4)
    };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ score: _score, ...rest }) => rest);

  const weakFinalsSet = new Set<string>();
  for (const sample of errorSamples) {
    if (sample.rootCause === 'nasal' || sample.rootCause === 'scheme_map') {
      const m = sample.pinyin.match(/(iang|iong|uang|ing|eng|ang|ian|uan|iao|ai|ei|ui|ao|ou|iu|ie|ve|ue|er|an|en|in|un|ong)$/);
      if (m) weakFinalsSet.add(m[1]);
    }
  }

  return {
    schemeId: scheme.id,
    schemeName: scheme.name,
    wpm,
    acc,
    charCount,
    wrongCount,
    kinetics,
    topRootCauses: ranked,
    errorSamples: errorSamples.slice(0, 8),
    weakFinals: Array.from(weakFinalsSet).slice(0, 5)
  };
}

export function buildMentorDiagnosisPrompt(
  telemetry: DiagnosisTelemetryPayload
): string {
  const causesText =
    telemetry.topRootCauses.length > 0
      ? telemetry.topRootCauses
          .map(
            (c, idx) =>
              `${idx + 1}. ${c.name}（本局命中 ${c.sessionHits} 次，衰减活跃权重 ${c.decayedWeight}）`
          )
          .join('\n')
      : '暂无明显单维度错题（本局主要以稳固节奏与提升盲打速度为主）';

  const samplesText =
    telemetry.errorSamples.length > 0
      ? telemetry.errorSamples
          .map(
            (s) =>
              `${s.char}: 期望 ${s.expectedCode.toUpperCase()} / 实按 ${s.typedCode.toUpperCase()}（${s.rootCauseName}）`
          )
          .join('；')
      : '本局零错字样本';

  return `你是一位专业、犀利的中文双拼输入法私人教练。请基于以下用户的「${telemetry.schemeName}」结构化诊断遥测 JSON 进行深度问诊并生成靶向练习短文：

- 方案：${telemetry.schemeName}
- 本局成绩：${telemetry.wpm} 字/分 · 准确率 ${telemetry.acc}%（共 ${telemetry.charCount} 字，错 ${telemetry.wrongCount} 次）
- 两段式 IKI 动力学画像：平均首键启动延迟 ${telemetry.kinetics.avgStartLatencyMs}ms vs 字内双拍延迟 ${telemetry.kinetics.avgIntraLatencyMs}ms → 判定为「${telemetry.kinetics.profileLabel}」
- Top 3 根因（含时间/连对衰减权重）：
${causesText}
- 本局具体错字映射样本：${samplesText}

【严格输出要求】
1. 必须严格返回合法 JSON，不要附带 Markdown 代码块（如 \`\`\`json）或任何前后闲聊文字。
2. JSON 结构必须严格为：
{
  "rootCauseAnalysis": "1-2句一针见血指出核心习惯病根（结合首键延迟 vs 双拍延迟说明是脑子读音犹豫还是手指韵母没记住）",
  "fixTips": ["可直接照做的具体纠偏口诀或指法练习建议1", "具体建议2"],
  "targetedDrillText": "一段80到120字的通顺、有趣、现代自然中文短文，高密度自然嵌入用户Top3弱点韵母或易混音字词"
}
3. targetedDrillText 字段内只能包含一段纯中文自然短文，严禁包含换行符、Markdown 标记（如 **、#、>）、未转义的双引号、拼音字母或双拼编码。`;
}
