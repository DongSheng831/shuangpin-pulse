const CANCEL_SETTLE_MS = 30;
const REPEAT_GAP_MS = 280;
const PASS_FALLBACK_MS = 1100;
const EDGE_TTS_TIMEOUT_MS = 2500;
const EDGE_TTS_RATE_LIMIT_COOLDOWN_MS = 120_000;

const edgeAudioCache = new Map<string, string>();
let edgeDisabledForSession = false;
let edgeCooldownUntilMs = 0;
let edgeDegradeNotified = false;
let edgeDegradeListener: ((msg: string) => void) | null = null;

export function setEdgeTtsDegradeListener(
  listener: ((msg: string) => void) | null
): void {
  edgeDegradeListener = listener;
}

export function resetEdgeTtsState(): void {
  edgeDisabledForSession = false;
  edgeCooldownUntilMs = 0;
  edgeDegradeNotified = false;
  for (const url of edgeAudioCache.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revoke errors
    }
  }
  edgeAudioCache.clear();
}

export function getEdgeTtsCircuitState(): {
  disabledForSession: boolean;
  cooldownUntilMs: number;
} {
  return {
    disabledForSession: edgeDisabledForSession,
    cooldownUntilMs: edgeCooldownUntilMs
  };
}

function notifyEdgeDegradedOnce(msg: string): void {
  if (edgeDegradeNotified || !edgeDegradeListener) return;
  edgeDegradeNotified = true;
  try {
    edgeDegradeListener(msg);
  } catch {
    // Ignore listener errors
  }
}

export async function requestEdgeTtsAudio(
  text: string,
  options: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    nowMs?: number;
  } = {}
): Promise<{ ok: boolean; objectUrl?: string; status?: number }> {
  const clean = String(text || '').trim();
  if (!clean) return { ok: false };

  const cached = edgeAudioCache.get(clean);
  if (cached) return { ok: true, objectUrl: cached };

  const nowMs = options.nowMs ?? Date.now();
  if (edgeDisabledForSession || nowMs < edgeCooldownUntilMs) {
    return { ok: false };
  }

  const fetchImpl = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  if (!fetchImpl) return { ok: false };

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutMs = options.timeoutMs ?? EDGE_TTS_TIMEOUT_MS;
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;

  try {
    const resp = await fetchImpl(`/api/tts?text=${encodeURIComponent(clean)}`, {
      method: 'GET',
      signal: controller?.signal
    });

    if (resp.status === 429) {
      edgeCooldownUntilMs = (options.nowMs ?? Date.now()) + EDGE_TTS_RATE_LIMIT_COOLDOWN_MS;
      notifyEdgeDegradedOnce('纠音服务繁忙，已静默切换本地语音');
      return { ok: false, status: 429 };
    }

    if (resp.status === 503 || !resp.ok) {
      edgeDisabledForSession = true;
      notifyEdgeDegradedOnce('边缘纠音暂不可用，已静默切换本地语音');
      return { ok: false, status: resp.status };
    }

    const blob = await resp.blob();
    if (!blob || blob.size === 0 || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return { ok: false };
    }
    if (edgeAudioCache.size >= 80) {
      const oldestKey = edgeAudioCache.keys().next().value;
      if (oldestKey) {
        const oldUrl = edgeAudioCache.get(oldestKey);
        edgeAudioCache.delete(oldestKey);
        if (oldUrl) {
          try {
            URL.revokeObjectURL(oldUrl);
          } catch {
            // Ignore
          }
        }
      }
    }
    const objectUrl = URL.createObjectURL(blob);
    edgeAudioCache.set(clean, objectUrl);
    return { ok: true, objectUrl, status: 200 };
  } catch {
    edgeCooldownUntilMs = (options.nowMs ?? Date.now()) + 30_000;
    notifyEdgeDegradedOnce('纠音连接超时，已静默切换本地语音');
    return { ok: false };
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

const NATURAL_TAG_REGEX = /(Natural|Online|Neural)/i;
const ENHANCED_TAG_REGEX = /(Enhanced|Premium)/i;
const LOCAL_FEMALE_BONUS_REGEX = /(Tingting|Ting-Ting|Meijia|Sinji|Natural|Neural)/i;
const MALE_VOICE_REGEX = /(Kangkang|Yunxi|Yunyang|Yunjian)/i;

export type VoiceCandidate = Pick<
  SpeechSynthesisVoice,
  'name' | 'lang' | 'localService'
>;

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function isGoogleVoice(v: Pick<SpeechSynthesisVoice, 'name'>): boolean {
  return /google/i.test(v.name || '');
}

export function isMicrosoftNaturalVoice(v: VoiceCandidate | null): boolean {
  if (!v || isGoogleVoice(v)) return false;
  const name = v.name || '';
  if (/(Xiaoxiao|Xiaoyi)/i.test(name) && NATURAL_TAG_REGEX.test(name)) {
    return true;
  }
  return /Microsoft/i.test(name) && NATURAL_TAG_REGEX.test(name);
}

/**
 * Scores a browser SpeechSynthesisVoice for Mainland China zero-proxy naturalness:
 * 1. Hard-blocks all Google voices (unreachable without proxy in Mainland China).
 * 2. Tier 1: Microsoft Xiaoxiao / Xiaoyi Natural/Online neural female voices.
 * 3. Tier 2: Apple / mobile high-quality natural female voices (Tingting, Meijia, Sinji, Enhanced/Premium zh-CN).
 * 4. Tier 3: Windows local female voices (Yaoyao, Huihui) & local zh-CN / zh* fallback.
 */
export function scoreZhVoice(
  v: VoiceCandidate
): { score: number; isNeural: boolean } {
  if (isGoogleVoice(v)) {
    return { score: -1, isNeural: false };
  }

  const name = v.name || '';
  const lang = v.lang || '';
  const isZhCn = /^zh[-_]CN/i.test(lang);
  const isZhAny = /^zh/i.test(lang);
  const hasNaturalTag = NATURAL_TAG_REGEX.test(name);
  const hasEnhancedTag = ENHANCED_TAG_REGEX.test(name);

  // Tier 1: Microsoft Xiaoxiao / Xiaoyi Natural Online female
  if (/Xiaoxiao/i.test(name)) {
    return { score: hasNaturalTag ? 500 : 450, isNeural: true };
  }
  if (/Xiaoyi/i.test(name)) {
    return { score: hasNaturalTag ? 480 : 440, isNeural: true };
  }
  if (/Microsoft/i.test(name) && hasNaturalTag && isZhAny) {
    const malePenalty = MALE_VOICE_REGEX.test(name) ? -80 : 0;
    return { score: 420 + malePenalty, isNeural: true };
  }

  // Tier 2: Apple / mobile natural female voices
  if (/(Tingting|Ting-Ting)/i.test(name)) {
    let score = 360;
    if (hasEnhancedTag) score += 20;
    if (isZhCn) score += 10;
    return { score, isNeural: false };
  }
  if (/(Meijia|Sinji)/i.test(name)) {
    let score = 330;
    if (hasEnhancedTag) score += 20;
    return { score, isNeural: false };
  }
  if (isZhCn && hasEnhancedTag && !MALE_VOICE_REGEX.test(name)) {
    return { score: 320, isNeural: false };
  }

  // Tier 3: Windows local female & system local fallback
  if (/Microsoft\s+Yaoyao/i.test(name)) {
    return { score: 260, isNeural: false };
  }
  if (/Microsoft\s+Huihui/i.test(name)) {
    return { score: 240, isNeural: false };
  }

  if (v.localService === true) {
    if (isZhCn) {
      let score = 200;
      if (LOCAL_FEMALE_BONUS_REGEX.test(name)) score += 15;
      if (MALE_VOICE_REGEX.test(name)) score -= 30;
      return { score, isNeural: false };
    }
    if (isZhAny) {
      let score = 100;
      if (LOCAL_FEMALE_BONUS_REGEX.test(name)) score += 15;
      if (MALE_VOICE_REGEX.test(name)) score -= 30;
      return { score, isNeural: false };
    }
  }

  return { score: -1, isNeural: false };
}

export function selectBestDomesticZhVoice<T extends VoiceCandidate>(
  voices: T[]
): T | null {
  const candidates = voices
    .filter((v) => !isGoogleVoice(v))
    .map((voice) => ({ voice, ...scoreZhVoice(voice) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return candidates[0]?.voice || null;
}

export function getVoiceSpeechParams(
  voice: VoiceCandidate | null,
  slowMode = false
): { rate: number; pitch: number } {
  if (isMicrosoftNaturalVoice(voice)) {
    return {
      rate: slowMode ? 0.72 : 0.96,
      pitch: 1.02
    };
  }
  return {
    rate: slowMode ? 0.72 : 0.92,
    pitch: 1.05
  };
}

class TeacherAudioEngine {
  public slowMode = false;
  private zhVoice: SpeechSynthesisVoice | null = null;
  private speechSessionId = 0;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private unlocked = false;

  constructor() {
    if (!isSpeechSynthesisSupported()) return;
    this.loadVoice();
    try {
      const synth = window.speechSynthesis;
      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', () => this.loadVoice());
      } else {
        synth.onvoiceschanged = () => this.loadVoice();
      }
    } catch {
      // Ignore voiceschanged listener errors on restricted WebViews
    }
  }

  public get rate(): number {
    return getVoiceSpeechParams(this.zhVoice, this.slowMode).rate;
  }

  public set rate(value: number) {
    this.slowMode = value < 0.8;
  }

  public setSlowMode(slow: boolean): void {
    this.slowMode = slow;
  }

  public loadVoice(): void {
    if (!isSpeechSynthesisSupported()) return;
    try {
      const raw = window.speechSynthesis.getVoices() || [];
      this.zhVoice = selectBestDomesticZhVoice(raw);
    } catch {
      // Ignore getVoices errors
    }
  }

  /**
   * Synchronously unlocks iOS Safari / WeChat WebView speech synthesis
   * inside the first pointerdown / touchstart gesture.
   */
  public unlock(): void {
    if (this.unlocked || !isSpeechSynthesisSupported()) return;
    try {
      const u = new SpeechSynthesisUtterance('');
      u.lang = 'zh-CN';
      u.volume = 0;
      window.speechSynthesis.speak(u);
      this.unlocked = true;
      this.loadVoice();
    } catch {
      // Silently ignore on unsupported kernels
    }
  }

  private scheduleTimer(fn: () => void, delayMs: number): ReturnType<typeof setTimeout> {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, delayMs);
    this.timers.add(id);
    return id;
  }

  private clearAllTimers(): void {
    for (const id of this.timers) {
      clearTimeout(id);
    }
    this.timers.clear();
  }

  public stop(): void {
    this.speechSessionId += 1;
    this.clearAllTimers();
    if (!isSpeechSynthesisSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speech synthesis cancel errors
    }
  }

  private buildUtterance(text: string): SpeechSynthesisUtterance {
    if (!this.zhVoice) {
      this.loadVoice();
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    const params = getVoiceSpeechParams(this.zhVoice, this.slowMode);
    u.rate = params.rate;
    u.pitch = params.pitch;
    if (this.zhVoice && !isGoogleVoice(this.zhVoice)) {
      u.voice = this.zhVoice;
    }
    return u;
  }

  private safeSpeak(utterance: SpeechSynthesisUtterance): void {
    if (!isSpeechSynthesisSupported()) return;
    try {
      if (typeof window.speechSynthesis.resume === 'function') {
        window.speechSynthesis.resume();
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      // Silently skip on restricted browsers
    }
  }

  /**
   * Natural two-pass teacher pronunciation with a 280ms pause between passes,
   * 30ms post-cancel anti-clip buffer, and speechSessionId interruption guard.
   */
  public speakTwiceImmediate(char: string): void {
    if (!char) return;
    this.stop();
    const sessionId = this.speechSessionId;

    const edgeEnabled =
      typeof import.meta !== 'undefined' &&
      (import.meta as { env?: Record<string, string | undefined> }).env
        ?.VITE_ENABLE_EDGE_TTS === 'true';

    if (
      edgeEnabled &&
      typeof Audio !== 'undefined' &&
      !edgeDisabledForSession &&
      Date.now() >= edgeCooldownUntilMs
    ) {
      void requestEdgeTtsAudio(char).then((res) => {
        if (sessionId !== this.speechSessionId) return;
        if (res.ok && res.objectUrl) {
          try {
            const audio = new Audio(res.objectUrl);
            audio.onended = () => {
              this.scheduleTimer(() => {
                if (sessionId !== this.speechSessionId) return;
                try {
                  const audio2 = new Audio(res.objectUrl);
                  void audio2.play().catch(() => {});
                } catch {
                  // Ignore
                }
              }, REPEAT_GAP_MS);
            };
            void audio.play().catch(() => {
              this.speakTwiceWithBrowser(char, sessionId);
            });
            return;
          } catch {
            // Fallback to browser synthesis
          }
        }
        this.speakTwiceWithBrowser(char, sessionId);
      });
      return;
    }

    this.speakTwiceWithBrowser(char, sessionId);
  }

  private speakTwiceWithBrowser(char: string, sessionId: number): void {
    if (!isSpeechSynthesisSupported()) return;

    this.scheduleTimer(() => {
      if (sessionId !== this.speechSessionId) return;
      try {
        const u1 = this.buildUtterance(char);
        let secondScheduled = false;
        let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

        const scheduleSecondPass = () => {
          if (secondScheduled || sessionId !== this.speechSessionId) return;
          secondScheduled = true;
          if (fallbackTimer !== null) {
            clearTimeout(fallbackTimer);
            this.timers.delete(fallbackTimer);
            fallbackTimer = null;
          }
          this.scheduleTimer(() => {
            if (sessionId !== this.speechSessionId) return;
            try {
              const u2 = this.buildUtterance(char);
              this.safeSpeak(u2);
            } catch {
              // Ignore utterance construction errors
            }
          }, REPEAT_GAP_MS);
        };

        u1.onend = () => scheduleSecondPass();
        u1.onerror = () => {
          if (fallbackTimer !== null) {
            clearTimeout(fallbackTimer);
            this.timers.delete(fallbackTimer);
            fallbackTimer = null;
          }
        };

        fallbackTimer = this.scheduleTimer(scheduleSecondPass, PASS_FALLBACK_MS);
        this.safeSpeak(u1);
      } catch {
        // Silently ignore unsupported browser speech errors
      }
    }, CANCEL_SETTLE_MS);
  }
}

export const teacherAudio = new TeacherAudioEngine();
