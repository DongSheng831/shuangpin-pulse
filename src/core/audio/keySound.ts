import {
  SOUND_SPRITES,
  type ActiveSoundMode,
  type KeyAudioSlice
} from './soundSprites';

export type SoundMode = ActiveSoundMode | 'mute';

export type KeyStrokePhase = 'initial' | 'final' | 'error';

export const SOUND_MODE_ORDER: SoundMode[] = [
  'mahjong',
  'clicky',
  'tactile',
  'mute'
];

export const SOUND_MODE_LABEL: Record<SoundMode, string> = {
  mahjong: '麻将音',
  clicky: '青轴',
  tactile: '茶轴',
  mute: '静音'
};

export function isValidSoundMode(val: unknown): val is SoundMode {
  return typeof val === 'string' && SOUND_MODE_ORDER.includes(val as SoundMode);
}

/**
 * Normalizes persisted soundMode preference, seamlessly migrating legacy 'silent' / 'typewriter' to 'clicky'.
 */
export function normalizeSoundMode(val: unknown): SoundMode {
  if (val === 'silent' || val === 'typewriter') return 'clicky';
  return isValidSoundMode(val) ? val : 'mahjong';
}

const KEY_PAN_MAP: Record<string, number> = {
  q: -0.25, w: -0.19, e: -0.13, r: -0.07, t: -0.02, y: 0.03, u: 0.08, i: 0.14, o: 0.2, p: 0.25,
  a: -0.24, s: -0.18, d: -0.12, f: -0.06, g: 0.0, h: 0.05, j: 0.11, k: 0.17, l: 0.22, ';': 0.25,
  z: -0.22, x: -0.15, c: -0.09, v: -0.03, b: 0.02, n: 0.08, m: 0.15,
  space: 0,
  ' ': 0,
  enter: 0.24,
  backspace: 0.24
};

export function getKeyStereoPan(keyName?: string): number {
  if (!keyName) return 0;
  const norm = keyName.toLowerCase();
  if (norm in KEY_PAN_MAP) return KEY_PAN_MAP[norm];
  return 0;
}

let audioCtx: AudioContext | null = null;
const rawArrayBuffers = new Map<ActiveSoundMode, ArrayBuffer>();
const decodedBuffers = new Map<ActiveSoundMode, AudioBuffer>();
const loadingPromises = new Map<ActiveSoundMode, Promise<void>>();
const decodingPromises = new Map<ActiveSoundMode, Promise<AudioBuffer | null>>();
let roundRobinIdx = 0;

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

async function decodeCachedBuffer(
  mode: ActiveSoundMode,
  ctx: AudioContext
): Promise<AudioBuffer | null> {
  const existing = decodedBuffers.get(mode);
  if (existing) return existing;

  const inflight = decodingPromises.get(mode);
  if (inflight) return inflight;

  const raw = rawArrayBuffers.get(mode);
  if (!raw) return null;

  const task = ctx
    .decodeAudioData(raw.slice(0))
    .then((decoded) => {
      decodedBuffers.set(mode, decoded);
      return decoded;
    })
    .catch(() => null)
    .finally(() => {
      decodingPromises.delete(mode);
    });

  decodingPromises.set(mode, task);
  return task;
}

/**
 * Pre-fetches and pre-decodes the real MP3 sprite pack for a given switch mode.
 */
export async function preloadSoundPack(mode: SoundMode): Promise<void> {
  if (mode === 'mute' || typeof window === 'undefined' || typeof fetch !== 'function') {
    return;
  }
  if (decodedBuffers.has(mode)) return;

  const activeLoad = loadingPromises.get(mode);
  if (activeLoad) return activeLoad;

  const pack = SOUND_SPRITES[mode];
  const task = (async () => {
    try {
      if (!rawArrayBuffers.has(mode)) {
        const resp = await fetch(pack.url);
        if (!resp.ok) return;
        const buf = await resp.arrayBuffer();
        rawArrayBuffers.set(mode, buf);
      }
      const ctx = audioCtx;
      if (ctx) {
        await decodeCachedBuffer(mode, ctx);
      }
    } catch {
      // Ignore network/decode errors silently
    } finally {
      loadingPromises.delete(mode);
    }
  })();

  loadingPromises.set(mode, task);
  return task;
}

/**
 * Synchronously unlocks/resumes Web Audio inside a user gesture
 * and decodes any already-fetched sound packs.
 */
export function unlockAudioContext(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    for (const mode of rawArrayBuffers.keys()) {
      if (!decodedBuffers.has(mode)) {
        void decodeCachedBuffer(mode, ctx);
      }
    }
  } catch {
    // Ignore autoplay unlock errors
  }
}

function selectKeySlice(mode: ActiveSoundMode, keyName?: string): KeyAudioSlice {
  const pack = SOUND_SPRITES[mode];
  const norm = (keyName || '').toLowerCase();

  if (norm === ' ' || norm === 'space') return pack.space;
  if (norm === 'enter') return pack.enter;
  if (norm === 'backspace') return pack.backspace;

  if (norm.length === 1) {
    const idx = norm.charCodeAt(0) % pack.alpha.length;
    return pack.alpha[idx];
  }

  const slice = pack.alpha[roundRobinIdx % pack.alpha.length];
  roundRobinIdx = (roundRobinIdx + 1) % pack.alpha.length;
  return slice;
}

function randomInRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function playSpriteSlice(
  mode: ActiveSoundMode,
  isUp: boolean,
  phase: KeyStrokePhase,
  keyName?: string
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const buffer = decodedBuffers.get(mode);
  if (!buffer) {
    void preloadSoundPack(mode).then(() => {
      if (audioCtx && rawArrayBuffers.has(mode) && !decodedBuffers.has(mode)) {
        void decodeCachedBuffer(mode, audioCtx);
      }
    });
    return;
  }

  const slice = selectKeySlice(mode, keyName);
  const [offset, duration] = isUp ? slice.up : slice.down;
  if (offset >= buffer.duration) return;

  const safeDur = Math.min(duration, Math.max(0.01, buffer.duration - offset));
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  // Humanize playback pitch (0.97 ~ 1.03) and volume (±5%)
  let rate = randomInRange(0.97, 1.03);
  let gainVal = randomInRange(0.95, 1.05);

  if (isUp) {
    gainVal *= 0.36;
  } else if (phase === 'error') {
    rate *= 0.84;
    gainVal *= 0.72;
  } else if (phase === 'initial') {
    gainVal *= 0.94;
  }

  source.playbackRate.value = rate;

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(gainVal, ctx.currentTime);

  const pan = getKeyStereoPan(keyName);
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, ctx.currentTime);
    source.connect(gainNode);
    gainNode.connect(panner);
    panner.connect(ctx.destination);
  } else {
    source.connect(gainNode);
    gainNode.connect(ctx.destination);
  }

  source.start(ctx.currentTime, offset, safeDur);
}

/**
 * Plays zero-latency real recorded mechanical switch down sound (polyphonic AudioBuffer).
 */
export function playKeySound(
  mode: SoundMode,
  phaseOrError: KeyStrokePhase | boolean = 'final',
  keyName?: string
): void {
  if (mode === 'mute') return;
  const phase: KeyStrokePhase =
    typeof phaseOrError === 'boolean'
      ? phaseOrError
        ? 'error'
        : 'final'
      : phaseOrError;

  try {
    playSpriteSlice(mode, false, phase, keyName);
  } catch {
    // Ignore Web Audio errors when blocked by browser autoplay policies
  }
}

/**
 * Plays subtle real recorded switch key-up rebound sound.
 */
export function playKeyUpSound(mode: SoundMode, keyName?: string): void {
  if (mode === 'mute') return;
  try {
    playSpriteSlice(mode, true, 'final', keyName);
  } catch {
    // Ignore Web Audio errors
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
    const notes = [523.25, 659.25];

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
