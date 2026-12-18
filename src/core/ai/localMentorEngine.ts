import { PRESET_CORPUS, type CampCategory } from '../corpus/presets';
import { getDimensionMeta, type DiagDimensionKey } from '../diagnosis/diagnoser';
import type { ShuangpinScheme } from '../schemes/types';
import type { MentorDiagnosisCardData } from './mentorRouter';
import type { DiagnosisTelemetryPayload } from './telemetry';

const DIM_TO_CAMP: Record<DiagDimensionKey, CampCategory> = {
  nasal: 'nasal',
  retroflex: 'retroflex',
  nlfh: 'nlfh',
  scheme_map: 'scheme_keys',
  zero_initial: 'scheme_keys',
  fullpy: 'scheme_keys',
  cross_scheme: 'scheme_keys',
  adjacent: 'mixed',
  transpose: 'mixed'
};

function countChineseChars(text: string): number {
  return (text.match(/[\u4e00-\u9fa5]/g) || []).length;
}

function buildTargetedDrillFromCorpus(
  telemetry: DiagnosisTelemetryPayload
): string {
  const topDims = telemetry.topRootCauses.map((c) => c.dimension);
  const preferredCamps = new Set<CampCategory>(
    topDims.map((d) => DIM_TO_CAMP[d] || 'mixed')
  );
  if (preferredCamps.size === 0) {
    preferredCamps.add('mixed');
    preferredCamps.add('scheme_keys');
  }

  const targetChars = new Set<string>(
    telemetry.errorSamples.map((s) => s.char)
  );

  // Collect candidate sentences across preferred camps
  const candidates: Array<{ sentence: string; score: number }> = [];
  const seen = new Set<string>();

  for (const camp of [...preferredCamps, 'mixed' as CampCategory]) {
    const articles = PRESET_CORPUS[camp] || [];
    for (const art of articles) {
      const parts = art.text
        .split(/(?<=[。！？])/)
        .map((s) => s.trim())
        .filter((s) => countChineseChars(s) >= 12);

      for (const sentence of parts) {
        if (seen.has(sentence)) continue;
        seen.add(sentence);

        let score = preferredCamps.has(camp) ? 4 : 1;
        for (const ch of sentence) {
          if (targetChars.has(ch)) score += 3;
        }
        candidates.push({ sentence, score });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  let assembled = '';
  let hanCount = 0;
  for (const item of candidates) {
    const sCount = countChineseChars(item.sentence);
    if (hanCount + sCount > 120 && hanCount >= 80) break;
    assembled += item.sentence;
    hanCount += sCount;
    if (hanCount >= 95) break;
  }

  // Ensure strictly within 80-120 Chinese chars if short
  if (hanCount < 80) {
    for (const art of PRESET_CORPUS.mixed) {
      if (hanCount >= 80) break;
      for (const ch of art.text) {
        assembled += ch;
        if (/[\u4e00-\u9fa5]/.test(ch)) hanCount += 1;
        if (hanCount >= 100 && /[。！？]/.test(ch)) break;
        if (hanCount >= 115) break;
      }
    }
  }

  return assembled.trim();
}

export function runLocalEnhancedDiagnosis(
  telemetry: DiagnosisTelemetryPayload,
  scheme: ShuangpinScheme,
  fallbackReason?: string
): MentorDiagnosisCardData {
  const meta = getDimensionMeta(scheme);
  const top1 = telemetry.topRootCauses[0];
  const top2 = telemetry.topRootCauses[1];

  const kineticsLead =
    telemetry.kinetics.profileType === 'hesitation'
      ? `首键启动均值 ${telemetry.kinetics.avgStartLatencyMs}ms 明显慢于双拍 ${telemetry.kinetics.avgIntraLatencyMs}ms，属于典型的「反应犹豫型」——读音到声母的条件反射慢了半拍。`
      : telemetry.kinetics.profileType === 'motor_unfamiliar'
        ? `字内双拍均值 ${telemetry.kinetics.avgIntraLatencyMs}ms 偏高（首键 ${telemetry.kinetics.avgStartLatencyMs}ms），属于「指法生疏型」——声母认得出但韵母键位还没形成肌肉记忆。`
        : `首键 ${telemetry.kinetics.avgStartLatencyMs}ms 与双拍 ${telemetry.kinetics.avgIntraLatencyMs}ms 比例均衡。`;

  let rootCauseAnalysis = kineticsLead;
  if (top1) {
    const sample = telemetry.errorSamples[0];
    const sampleStr = sample
      ? `（如「${sample.char}」期望 ${sample.expectedCode.toUpperCase()} 却按成 ${sample.typedCode.toUpperCase()}）`
      : '';
    rootCauseAnalysis += `本局核心病根集中在「${top1.name}」${
      top2 ? `与「${top2.name}」` : ''
    }${sampleStr}。`;
  } else {
    rootCauseAnalysis += '本局几乎没有明显错误，重点在于继续压缩高频字词的双拍停顿，稳定保持 95% 以上准确率。';
  }

  const fixTips: string[] = [];
  for (const cause of telemetry.topRootCauses.slice(0, 2)) {
    const dimMeta = meta[cause.dimension];
    if (cause.dimension === 'nasal') {
      fixTips.push(
        `前后鼻音分离：遇到 in/en/an 先收舌尖再落韵母键，ing/eng/ang 保持舌根共鸣，避免两键混敲。`
      );
    } else if (cause.dimension === 'retroflex') {
      fixTips.push(
        `平翘舌条件反射：在${scheme.name}中把 zh→${scheme.initials.zh.toUpperCase()}、ch→${scheme.initials.ch.toUpperCase()}、sh→${scheme.initials.sh.toUpperCase()} 绑定成单音节直觉，不再纠结平翘舌。`
      );
    } else if (cause.dimension === 'zero_initial') {
      fixTips.push(`零声母规则：${dimMeta.desc}，遇到「啊/安/恩/欧」先落引导键再敲韵母。`);
    } else if (cause.dimension === 'cross_scheme') {
      fixTips.push(
        `剥离旧方案肌肉记忆：遇到错字停顿 0.3 秒看清提示键位，强制用${scheme.name}重写两遍覆盖旧习惯。`
      );
    } else if (cause.dimension === 'transpose') {
      fixTips.push('抑制抢键倒序：第 1 键声母落稳后再按第 2 键韵母，宁可微降 5 WPM 也要保证两拍顺序。');
    } else {
      fixTips.push(`${dimMeta.name}：${dimMeta.desc}。`);
    }
  }

  if (fixTips.length < 2) {
    if (telemetry.kinetics.slowIntraChars.length > 0) {
      const slowList = telemetry.kinetics.slowIntraChars
        .slice(0, 3)
        .map((c) => c.char)
        .join('、');
      fixTips.push(`针对双拍偏慢的「${slowList}」做慢速三连击，建立声母→韵母的连贯指法弧线。`);
    } else {
      fixTips.push('保持当前节奏，优先把准确率稳在 95% 以上再逐步拉升击键频率。');
    }
  }

  return {
    source: 'l3_local',
    sourceBadge: 'L3 · 本地加强诊断引擎',
    fallbackReason,
    rootCauseAnalysis,
    fixTips: fixTips.slice(0, 3),
    targetedDrillText: buildTargetedDrillFromCorpus(telemetry)
  };
}
