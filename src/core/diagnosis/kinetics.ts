export interface CharKineticTiming {
  char: string;
  code: string;
  ms: number;
  startLatency?: number;
  intraLatency?: number;
}

export type KineticsProfileType = 'hesitation' | 'motor_unfamiliar' | 'balanced';

export interface SessionKineticsSummary {
  avgStartLatencyMs: number;
  avgIntraLatencyMs: number;
  sampleCount: number;
  profileType: KineticsProfileType;
  profileLabel: string;
  profileInsight: string;
  slowStartChars: Array<{ char: string; ms: number }>;
  slowIntraChars: Array<{ char: string; ms: number }>;
}

const MAX_KINETIC_SAMPLE_MS = 6000;

function roundMs(n: number): number {
  return Math.max(0, Math.round(n));
}

function clampSample(v: number): number {
  return Math.min(Math.max(0, v), MAX_KINETIC_SAMPLE_MS);
}

/**
 * Analyzes two-stage IKI kinetics across a completed session:
 * - startLatency: previous char completion -> 1st keystroke (cognitive/reading hesitation)
 * - intraLatency: 1st keystroke -> 2nd keystroke (final-key mapping / finger execution)
 */
export function analyzeSessionKinetics(
  timings: CharKineticTiming[]
): SessionKineticsSummary {
  if (!timings || timings.length === 0) {
    return {
      avgStartLatencyMs: 0,
      avgIntraLatencyMs: 0,
      sampleCount: 0,
      profileType: 'balanced',
      profileLabel: '节奏均衡型',
      profileInsight: '完成更多汉字后将自动生成首键与双拍动力学画像。',
      slowStartChars: [],
      slowIntraChars: []
    };
  }

  const startSamples: Array<{ char: string; ms: number }> = [];
  const intraSamples: Array<{ char: string; ms: number }> = [];

  timings.forEach((item, idx) => {
    const hasSplit =
      typeof item.startLatency === 'number' && typeof item.intraLatency === 'number';
    const startVal = hasSplit ? clampSample(item.startLatency!) : clampSample(item.ms * 0.6);
    const intraVal = hasSplit ? clampSample(item.intraLatency!) : clampSample(item.ms * 0.4);

    // Exclude the very first character's initial reading pause from startLatency average
    if (idx > 0) {
      startSamples.push({ char: item.char, ms: roundMs(startVal) });
    }
    intraSamples.push({ char: item.char, ms: roundMs(intraVal) });
  });

  const avgStart =
    startSamples.length > 0
      ? roundMs(startSamples.reduce((s, x) => s + x.ms, 0) / startSamples.length)
      : roundMs(timings[0]?.startLatency ?? timings[0]?.ms ?? 0);

  const avgIntra =
    intraSamples.length > 0
      ? roundMs(intraSamples.reduce((s, x) => s + x.ms, 0) / intraSamples.length)
      : 0;

  let profileType: KineticsProfileType = 'balanced';
  let profileLabel = '节奏均衡型';
  let profileInsight = `首键启动 ${avgStart}ms 与字内双拍 ${avgIntra}ms 衔接稳定，认知检索与手指执行较为同步。`;

  if (avgStart >= 360 && avgStart > avgIntra * 1.45) {
    profileType = 'hesitation';
    profileLabel = '反应犹豫型';
    profileInsight = `首键启动偏慢（均值 ${avgStart}ms vs 双拍 ${avgIntra}ms），主要耗时在读音反应或声母检索，建议配合默读与高频声母条件反射训练。`;
  } else if (avgIntra >= 240 && avgIntra >= avgStart * 0.92) {
    profileType = 'motor_unfamiliar';
    profileLabel = '指法生疏型';
    profileInsight = `字内双拍偏慢（均值 ${avgIntra}ms vs 首键 ${avgStart}ms），声母能看出来但韵母键位不够条件反射，建议重点突破韵母盲区键位。`;
  }

  const slowStartChars = [...startSamples]
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 4);
  const slowIntraChars = [...intraSamples]
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 4);

  return {
    avgStartLatencyMs: avgStart,
    avgIntraLatencyMs: avgIntra,
    sampleCount: timings.length,
    profileType,
    profileLabel,
    profileInsight,
    slowStartChars,
    slowIntraChars
  };
}
