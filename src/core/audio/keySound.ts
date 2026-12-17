export type SoundMode = 'mahjong' | 'tactile' | 'clicky' | 'typewriter' | 'mute';

export type KeyStrokePhase = 'initial' | 'final' | 'error';

export const SOUND_MODE_ORDER: SoundMode[] = [
  'mahjong',
  'tactile',
  'clicky',
  'typewriter',
  'mute'
];

export const SOUND_MODE_LABEL: Record<SoundMode, string> = {
  mahjong: '麻将音',
  tactile: '段落音',
  clicky: '青轴',
  typewriter: '打字机',
  mute: '静音'
};

export function isValidSoundMode(val: unknown): val is SoundMode {
  return typeof val === 'string' && SOUND_MODE_ORDER.includes(val as SoundMode);
}

/**
 * Normalizes persisted soundMode preference, seamlessly migrating legacy 'silent' to 'clicky'.
 */
export function normalizeSoundMode(val: unknown): SoundMode {
  if (val === 'silent') return 'clicky';
  return isValidSoundMode(val) ? val : 'mahjong';
}

let audioCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Synchronously unlocks/resumes Web Audio inside a user tap/click gesture
 * so iOS Safari and WeChat WKWebView can play keystrokes immediately.
 */
export function unlockAudioContext(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  } catch {
    // Ignore autoplay unlock errors
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.08);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

function jitter(base: number, ratio: number): number {
  return base * (1 + (Math.random() * 2 - 1) * ratio);
}

interface AcousticProfile {
  waveform: OscillatorType;
  startFreq: number;
  endFreq: number;
  bodyDecay: number;
  bodyGain: number;
  noiseFreq: number;
  noiseQ: number;
  noiseDecay: number;
  noiseGain: number;
  lowpassFreq?: number;
}

const PROFILES: Record<Exclude<SoundMode, 'mute' | 'clicky'>, AcousticProfile> = {
  // 麻将音 (Thock): 低频圆润闷响 + 柔和触底噪声
  mahjong: {
    waveform: 'triangle',
    startFreq: 235,
    endFreq: 86,
    bodyDecay: 0.052,
    bodyGain: 0.21,
    noiseFreq: 950,
    noiseQ: 0.9,
    noiseDecay: 0.028,
    noiseGain: 0.075,
    lowpassFreq: 1450
  },
  // 段落音 (Tactile): 中高频清脆微段落感
  tactile: {
    waveform: 'sine',
    startFreq: 520,
    endFreq: 185,
    bodyDecay: 0.036,
    bodyGain: 0.145,
    noiseFreq: 2200,
    noiseQ: 1.4,
    noiseDecay: 0.022,
    noiseGain: 0.07
  },
  // 打字机 (Typewriter): 清脆干练的机械撞击质感
  typewriter: {
    waveform: 'square',
    startFreq: 760,
    endFreq: 240,
    bodyDecay: 0.026,
    bodyGain: 0.085,
    noiseFreq: 3400,
    noiseQ: 1.8,
    noiseDecay: 0.024,
    noiseGain: 0.105,
    lowpassFreq: 4200
  }
};

/**
 * Synthesizes a dry, crisp physical Cherry MX Blue / click-bar switch ("咔-哒"):
 * zero harsh oscillator whistle, fast 2.4kHz plastic snap + 16ms warm bottom-out tap.
 */
function playClickyBlue(
  ctx: AudioContext,
  now: number,
  phase: 'initial' | 'final'
): void {
  const pitchMult = phase === 'initial' ? 1.07 : 0.93;
  const gainMult = phase === 'initial' ? 0.88 : 1.06;
  const noiseBuf = getNoiseBuffer(ctx);

  // 1. Dry click-bar plastic snap (t = 0): 2.4kHz bandpass + 6.5kHz lowpass, ultra-fast percussive decay
  const snapNoise = ctx.createBufferSource();
  snapNoise.buffer = noiseBuf;
  const snapBp = ctx.createBiquadFilter();
  snapBp.type = 'bandpass';
  snapBp.frequency.setValueAtTime(jitter(2400 * pitchMult, 0.04), now);
  snapBp.Q.setValueAtTime(1.2, now);

  const snapLp = ctx.createBiquadFilter();
  snapLp.type = 'lowpass';
  snapLp.frequency.setValueAtTime(6500, now);

  const snapGain = ctx.createGain();
  snapGain.gain.setValueAtTime(Math.max(0.02, jitter(0.34 * gainMult, 0.08)), now);
  snapGain.gain.setTargetAtTime(0.0001, now, 0.0022);

  snapNoise.connect(snapBp);
  snapBp.connect(snapLp);
  snapLp.connect(snapGain);
  snapGain.connect(ctx.destination);
  snapNoise.start(now);
  snapNoise.stop(now + 0.018);

  // 2. Short damped plastic click body (t = 0): 1.45kHz -> 580Hz, no tonal beep
  const bodyOsc = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  bodyOsc.type = 'triangle';
  bodyOsc.frequency.setValueAtTime(jitter(1450 * pitchMult, 0.04), now);
  bodyOsc.frequency.exponentialRampToValueAtTime(
    jitter(580 * pitchMult, 0.04),
    now + 0.009
  );
  bodyGain.gain.setValueAtTime(Math.max(0.01, jitter(0.12 * gainMult, 0.08)), now);
  bodyGain.gain.setTargetAtTime(0.0001, now, 0.003);

  bodyOsc.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  bodyOsc.start(now);
  bodyOsc.stop(now + 0.02);

  // 3. Bottom-out housing tap (+16ms): warm low-passed plastic thud ("哒")
  const tapTime = now + 0.016;
  const tapOsc = ctx.createOscillator();
  const tapLp = ctx.createBiquadFilter();
  const tapGain = ctx.createGain();
  tapOsc.type = 'triangle';
  tapOsc.frequency.setValueAtTime(jitter(220 * pitchMult, 0.04), tapTime);
  tapOsc.frequency.exponentialRampToValueAtTime(92, tapTime + 0.028);
  tapLp.type = 'lowpass';
  tapLp.frequency.setValueAtTime(750, tapTime);
  tapGain.gain.setValueAtTime(Math.max(0.015, jitter(0.15 * gainMult, 0.08)), tapTime);
  tapGain.gain.setTargetAtTime(0.0001, tapTime, 0.007);

  tapOsc.connect(tapLp);
  tapLp.connect(tapGain);
  tapGain.connect(ctx.destination);
  tapOsc.start(tapTime);
  tapOsc.stop(tapTime + 0.036);

  const tapNoise = ctx.createBufferSource();
  tapNoise.buffer = noiseBuf;
  const tapBp = ctx.createBiquadFilter();
  tapBp.type = 'bandpass';
  tapBp.frequency.setValueAtTime(jitter(900 * pitchMult, 0.04), tapTime);
  tapBp.Q.setValueAtTime(0.9, tapTime);
  const tapNoiseGain = ctx.createGain();
  tapNoiseGain.gain.setValueAtTime(
    Math.max(0.01, jitter(0.14 * gainMult, 0.08)),
    tapTime
  );
  tapNoiseGain.gain.setTargetAtTime(0.0001, tapTime, 0.0035);

  tapNoise.connect(tapBp);
  tapBp.connect(tapNoiseGain);
  tapNoiseGain.connect(ctx.destination);
  tapNoise.start(tapTime);
  tapNoise.stop(tapTime + 0.024);
}

function playSoftErrorThud(ctx: AudioContext, now: number): void {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(jitter(132, 0.04), now);
  osc.frequency.exponentialRampToValueAtTime(68, now + 0.095);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(260, now);

  gain.gain.setValueAtTime(jitter(0.11, 0.06), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.105);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.11);
}

/**
 * Plays synthesized mechanical key sound or soft error thud.
 * Supports both legacy boolean `isError` and explicit `KeyStrokePhase` ('initial' | 'final' | 'error').
 */
export function playKeySound(
  mode: SoundMode,
  phaseOrError: KeyStrokePhase | boolean = 'final'
): void {
  if (mode === 'mute') return;
  const phase: KeyStrokePhase =
    typeof phaseOrError === 'boolean'
      ? phaseOrError
        ? 'error'
        : 'final'
      : phaseOrError;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.004;
    if (phase === 'error') {
      playSoftErrorThud(ctx, now);
      return;
    }

    if (mode === 'clicky') {
      playClickyBlue(ctx, now, phase);
      return;
    }

    const profile = PROFILES[mode];
    const pitchMult = phase === 'initial' ? 1.07 : 0.93;
    const gainMult = phase === 'initial' ? 0.88 : 1.06;
    const decayMult = phase === 'initial' ? 0.88 : 1.08;

    // 1. Keystroke body oscillator with ±4% pitch & ±8% gain micro-jitter
    const osc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    const bodyDecay = profile.bodyDecay * decayMult;

    osc.type = profile.waveform;
    osc.frequency.setValueAtTime(jitter(profile.startFreq * pitchMult, 0.04), now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, jitter(profile.endFreq * pitchMult, 0.04)),
      now + bodyDecay
    );

    const startBodyGain = Math.max(0.005, jitter(profile.bodyGain * gainMult, 0.08));
    bodyGain.gain.setValueAtTime(startBodyGain, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + bodyDecay + 0.006);

    if (profile.lowpassFreq) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(profile.lowpassFreq, now);
      osc.connect(lp);
      lp.connect(bodyGain);
    } else {
      osc.connect(bodyGain);
    }
    bodyGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + bodyDecay + 0.012);

    // 2. Short filtered noise transient simulating switch bottom-out
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(jitter(profile.noiseFreq * pitchMult, 0.04), now);
    bp.Q.setValueAtTime(profile.noiseQ, now);

    const noiseGain = ctx.createGain();
    const noiseDecay = profile.noiseDecay * decayMult;
    const startNoiseGain = Math.max(0.002, jitter(profile.noiseGain * gainMult, 0.08));
    noiseGain.gain.setValueAtTime(startNoiseGain, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + noiseDecay);

    noise.connect(bp);
    bp.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + noiseDecay + 0.008);
  } catch {
    // Ignore Web Audio errors when blocked by browser autoplay policies
  }
}

/**
 * Plays a gentle two-note completion chime when finishing an article or 60s test.
 */
export function playCompletionChime(mode: SoundMode): void {
  if (mode === 'mute') return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.004;
    const baseGain = 0.055;
    const notes = [523.25, 659.25]; // C5 -> E5

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(baseGain, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  } catch {
    // Ignore Web Audio errors
  }
}
