const CACHE_NAME = 'shuangpin-tts-v1';
const EDGE_TTS_TIMEOUT_MS = 900;

const MICROSOFT_FEMALE_PRIORITY: Array<{ pattern: RegExp; score: number }> = [
  { pattern: /Microsoft\s+Xiaoxiao/i, score: 400 },
  { pattern: /Microsoft\s+Xiaoyi/i, score: 380 },
  { pattern: /Microsoft\s+Yaoyao/i, score: 360 },
  { pattern: /Microsoft\s+Huihui/i, score: 340 }
];

const LOCAL_FEMALE_BONUS_REGEX = /(Tingting|Ting-Ting|Natural|Neural)/i;
const MALE_VOICE_REGEX = /(Kangkang|Yunxi|Yunyang|Yunjian)/i;

export type VoiceCandidate = Pick<
  SpeechSynthesisVoice,
  'name' | 'lang' | 'localService'
>;

export function isGoogleVoice(v: Pick<SpeechSynthesisVoice, 'name'>): boolean {
  return /google/i.test(v.name || '');
}

/**
 * Scores a browser SpeechSynthesisVoice for Mainland China zero-proxy reliability:
 * 1. Hard-blocks all Google online voices (unreachable without proxy in Mainland China).
 * 2. Priority 1: Microsoft Chinese female voices (Xiaoxiao > Xiaoyi > Yaoyao > Huihui).
 * 3. Priority 2: Device-local (localService === true) zh-CN voices (macOS Tingting, iOS, Android).
 * 4. Fallback: Device-local (localService === true) any zh* voice.
 */
export function scoreZhVoice(
  v: VoiceCandidate
): { score: number; isNeural: boolean } {
  if (isGoogleVoice(v)) {
    return { score: -1, isNeural: false };
  }

  const name = v.name || '';
  const lang = v.lang || '';
  const isNeural = /(Natural|Online|Neural|Xiaoxiao|Xiaoyi)/i.test(name);

  for (const entry of MICROSOFT_FEMALE_PRIORITY) {
    if (entry.pattern.test(name)) {
      return { score: entry.score, isNeural };
    }
  }

  if (v.localService === true) {
    if (/^zh[-_]CN/i.test(lang)) {
      let score = 200;
      if (LOCAL_FEMALE_BONUS_REGEX.test(name)) score += 30;
      if (MALE_VOICE_REGEX.test(name)) score -= 30;
      return { score, isNeural };
    }
    if (/zh/i.test(lang)) {
      let score = 100;
      if (LOCAL_FEMALE_BONUS_REGEX.test(name)) score += 20;
      if (MALE_VOICE_REGEX.test(name)) score -= 30;
      return { score, isNeural };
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

/**
 * Strictly validates that an HTTP response from /api/tts is real audio/
 * and not an SPA HTML fallback (e.g. vite preview returning 200 text/html).
 */
export function isValidAudioResponse(
  resp: Pick<Response, 'ok' | 'headers'>,
  blobSize: number
): boolean {
  if (!resp.ok) return false;
  const ct = (resp.headers.get('content-type') || '').toLowerCase();
  return ct.includes('audio/') && blobSize > 128;
}

class TeacherAudioEngine {
  public rate = 0.9;
  private zhVoice: SpeechSynthesisVoice | null = null;
  private audioUrlCache = new Map<string, string>();
  private activeAudio: HTMLAudioElement | null = null;
  private activeAbort: AbortController | null = null;
  private edgeTtsAvailable: boolean | null = null;
  private playSeq = 0;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.loadVoice();
      window.speechSynthesis.onvoiceschanged = () => this.loadVoice();
    }
  }

  public loadVoice(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const raw = window.speechSynthesis.getVoices() || [];
    this.zhVoice = selectBestDomesticZhVoice(raw);
  }

  public stop(): void {
    this.playSeq += 1;
    if (this.activeAbort) {
      try {
        this.activeAbort.abort();
      } catch {
        // Ignore abort errors
      }
      this.activeAbort = null;
    }
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        // Ignore audio stop errors
      }
      this.activeAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis cancel errors
      }
    }
  }

  private speakViaWebSpeech(text: string): void {
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (!this.zhVoice) {
      this.loadVoice();
    }
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN';
      u.rate = this.rate;
      u.pitch = 1.02;
      if (this.zhVoice && !isGoogleVoice(this.zhVoice)) {
        u.voice = this.zhVoice;
      }
      window.speechSynthesis.speak(u);
    } catch {
      // Ignore speech synthesis errors
    }
  }

  private playObjectUrl(
    url: string,
    text: string,
    cacheKey: string,
    seq: number
  ): boolean {
    if (seq !== this.playSeq) return false;
    try {
      const audio = new Audio(url);
      this.activeAudio = audio;
      void audio.play().catch(() => {
        this.audioUrlCache.delete(cacheKey);
        if (seq === this.playSeq) {
          this.speakViaWebSpeech(text);
        }
      });
      return true;
    } catch {
      return false;
    }
  }

  private async playViaEdgeTts(text: string, seq: number): Promise<void> {
    const endpointUrl = `/api/tts?text=${encodeURIComponent(text)}&rate=${this.rate}`;
    const cacheKey = `${this.rate}::${text}`;

    // 1. Memory cache (0ms)
    const memUrl = this.audioUrlCache.get(cacheKey);
    if (memUrl) {
      if (this.playObjectUrl(memUrl, text, cacheKey, seq)) return;
    }

    // 2. Browser Cache API (persistent across reloads)
    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(CACHE_NAME);
        const cachedResp = await cache.match(endpointUrl);
        if (cachedResp && seq === this.playSeq) {
          const blob = await cachedResp.blob();
          if (isValidAudioResponse(cachedResp, blob.size)) {
            const objUrl = URL.createObjectURL(blob);
            this.rememberObjectUrl(cacheKey, objUrl);
            if (this.playObjectUrl(objUrl, text, cacheKey, seq)) return;
          } else {
            void cache.delete(endpointUrl);
          }
        }
      } catch {
        // Ignore Cache API errors
      }
    }

    if (seq !== this.playSeq) return;

    // 3. Edge TTS network fetch with strict <1s timeout & audio/ content-type check
    const controller = new AbortController();
    this.activeAbort = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, EDGE_TTS_TIMEOUT_MS);

    try {
      const resp = await fetch(endpointUrl, { signal: controller.signal });
      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (resp.status === 204 || !resp.ok || !ct.includes('audio/')) {
        this.edgeTtsAvailable = false;
        if (seq === this.playSeq) this.speakViaWebSpeech(text);
        return;
      }

      const cloned = resp.clone();
      const blob = await resp.blob();
      if (!isValidAudioResponse(resp, blob.size)) {
        this.edgeTtsAvailable = false;
        if (seq === this.playSeq) this.speakViaWebSpeech(text);
        return;
      }

      this.edgeTtsAvailable = true;
      if (typeof caches !== 'undefined') {
        void caches
          .open(CACHE_NAME)
          .then((c) => c.put(endpointUrl, cloned))
          .catch(() => {});
      }

      const objUrl = URL.createObjectURL(blob);
      this.rememberObjectUrl(cacheKey, objUrl);
      if (seq === this.playSeq) {
        this.playObjectUrl(objUrl, text, cacheKey, seq);
      }
    } catch {
      // If request timed out or failed (not cancelled by user typing next char), disable edge TTS
      if (timedOut || seq === this.playSeq) {
        this.edgeTtsAvailable = false;
        if (seq === this.playSeq) {
          this.speakViaWebSpeech(text);
        }
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (this.activeAbort === controller) {
        this.activeAbort = null;
      }
    }
  }

  private rememberObjectUrl(key: string, url: string): void {
    if (this.audioUrlCache.size >= 80) {
      const oldest = this.audioUrlCache.keys().next().value;
      if (oldest) {
        const oldUrl = this.audioUrlCache.get(oldest);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        this.audioUrlCache.delete(oldest);
      }
    }
    this.audioUrlCache.set(key, url);
  }

  /** Zero-latency unified primary-school teacher zh-CN pronunciation (reads twice). */
  public speakTwiceImmediate(char: string): void {
    if (!char || typeof window === 'undefined') return;
    this.stop();
    const seq = this.playSeq;
    const text = `${char}，${char}`;

    if (this.edgeTtsAvailable === false) {
      this.speakViaWebSpeech(text);
      return;
    }

    void this.playViaEdgeTts(text, seq).catch(() => {
      this.edgeTtsAvailable = false;
      if (seq === this.playSeq) {
        this.speakViaWebSpeech(text);
      }
    });
  }
}

export const teacherAudio = new TeacherAudioEngine();
