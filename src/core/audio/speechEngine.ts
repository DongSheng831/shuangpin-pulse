const NEURAL_REGEX =
  /(Natural|Online|Neural|Xiaoxiao|Xiaoyi|Google 普通话|Tingting|Ting-Ting)/i;
const MALE_OR_ROBOTIC_REGEX = /(Yunxi|Yunyang|Yunjian|Huihui|Kangkang|Yaoyao)/i;
const ZH_VOICE_REGEX =
  /^zh|Chinese|中文|普通话|Xiaoxiao|Xiaoyi|Tingting/i;
const CACHE_NAME = 'shuangpin-tts-v1';

export function isChineseVoice(
  v: Pick<SpeechSynthesisVoice, 'name' | 'lang'>
): boolean {
  return ZH_VOICE_REGEX.test(v.lang) || ZH_VOICE_REGEX.test(v.name);
}

/**
 * Scores local SpeechSynthesis voices for the single unified
 * "小学语文老师" gentle female Mandarin fallback.
 */
export function scoreZhVoice(
  v: Pick<SpeechSynthesisVoice, 'name' | 'lang'>
): { score: number; isNeural: boolean } {
  let score = 0;
  if (/^zh[-_]CN/i.test(v.lang)) {
    score += 50;
  } else if (/^zh/i.test(v.lang)) {
    score += 15;
  }

  const isNeural = NEURAL_REGEX.test(v.name);
  if (isNeural) {
    score += 100;
  }
  if (MALE_OR_ROBOTIC_REGEX.test(v.name)) {
    score -= 30;
  }

  return { score, isNeural };
}

/**
 * Strictly validates that an HTTP response from /api/tts is real audio
 * and not an SPA HTML fallback (e.g. vite preview returning 200 text/html).
 */
export function isValidAudioResponse(
  resp: Pick<Response, 'ok' | 'headers'>,
  blobSize: number
): boolean {
  if (!resp.ok) return false;
  const ct = (resp.headers.get('content-type') || '').toLowerCase();
  return ct.includes('audio') && blobSize > 128;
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
    const zhRaw = raw.filter((v) => isChineseVoice(v));
    if (zhRaw.length === 0) {
      this.zhVoice = null;
      return;
    }

    const sorted = [...zhRaw].sort(
      (a, b) => scoreZhVoice(b).score - scoreZhVoice(a).score
    );
    this.zhVoice = sorted[0] || null;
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
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN';
      u.rate = this.rate;
      u.pitch = 1.02;
      if (this.zhVoice) u.voice = this.zhVoice;
      window.speechSynthesis.speak(u);
    } catch {
      // Ignore speech synthesis errors
    }
  }

  private playObjectUrl(url: string, text: string, cacheKey: string, seq: number): boolean {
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

    // 3. Edge TTS network fetch with 1500ms timeout & strict audio content-type check
    const controller = new AbortController();
    this.activeAbort = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 1500);

    try {
      const resp = await fetch(endpointUrl, { signal: controller.signal });
      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (!resp.ok || !ct.includes('audio')) {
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
      if (seq === this.playSeq) {
        this.speakViaWebSpeech(text);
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

    void this.playViaEdgeTts(text, seq);
  }
}

export const teacherAudio = new TeacherAudioEngine();
