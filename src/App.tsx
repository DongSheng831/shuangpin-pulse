import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  importWithRecovery,
  isChunkLoadError,
  lazyWithRetry,
  tryReloadForStaleChunk
} from './components/AppErrorBoundary';
import { LeadKeyboard } from './components/LeadKeyboard';
import { CONTACT_INFO } from './core/contact';
import { Masthead } from './components/Masthead';
import { SegmentedDock } from './components/SegmentedDock';
import { TypingStage, type DiagFeedback, type HintMode } from './components/TypingStage';
import type { ClinicalSubmitState } from './components/ClinicalResultModal';
import type { CharTiming } from './components/SessionReportModal';
import type { LoginClaimContext, LoginContext } from './components/SyncModal';
import type { MentorDiagnosisCardData } from './core/ai/mentorRouter';
import type { DiagnosisTelemetryPayload, SessionErrorSample } from './core/ai/telemetry';
import {
  loadByokConfig,
  saveByokConfig,
  type ByokConfig,
  type TrainingResult
} from './core/ai/types';
import {
  normalizeSoundMode,
  playCompletionChime,
  playKeySound,
  playKeyUpSound,
  preloadSoundPack,
  SOUND_MODE_ORDER,
  unlockAudioContext,
  type SoundMode
} from './core/audio/keySound';
import { setEdgeTtsDegradeListener, teacherAudio } from './core/audio/speechEngine';
import {
  CAMP_META,
  getArticleTopicLabel,
  type ArticleItem,
  type CampCategory
} from './core/corpus/meta';
import {
  buildArchiveReportSnapshot,
  buildRoundReportSnapshot
} from './core/export/roundReportSnapshot';
import { buildClinicalPassage } from './core/corpus/clinicalPassage';
import { MIXED_ARTICLES } from './core/corpus/mixedCorpus';
import {
  loadRecentArticleHistory,
  markArticleVisited,
  pickNextArticleFromPool,
  saveRecentArticleHistory,
  type RecentArticleHistory
} from './core/corpus/queueCore';
import {
  diagnoseError,
  getDimensionMeta,
  PHONETIC_DIMS,
  type MotorDimKey,
  type PhoneticDimKey
} from './core/diagnosis/diagnoser';
import { validateClinicalRunIntegrity } from './core/leaderboard/antiCheat';
import {
  BOARD_MIN_ACCURACY,
  hasPendingCallsign,
  hasPendingGuestClaim
} from './core/leaderboard/constants';
import type {
  ClinicalRunSummary,
  GuestStartResult,
  GuestVerifyState,
  LeaderboardProfile,
  PendingGuestClaim
} from './core/leaderboard/clinicalService';
import {
  createDefaultArchive,
  createEmptyMotorStats,
  getCombinedDiagStats,
  getTodayStr,
  loadArchive,
  parseImportedArchiveJson,
  rebuildDailyHistoryFromSessions,
  saveArchive
} from './core/memory/db';
import { updateCharMemoryOnResult } from './core/memory/srs';
import type { SessionLogEntry, UserArchive } from './core/memory/types';
import type { TypingToken } from './core/pinyin/encoder';
import { createPlaceholderTokens } from './core/pinyin/placeholder';
import {
  customSchemeToRuntime,
  deleteCustomScheme,
  exportCustomSchemeJson,
  loadCustomSchemes,
  saveCustomSchemes,
  type CustomShuangpinScheme
} from './core/schemes/customSchemes';
import {
  getCachedScheme,
  loadSchemeById,
  preloadOtherSchemes,
  ZRM_SCHEME
} from './core/schemes/loader';
import {
  getSchemeMeta,
  isCustomSchemeId,
  resolveSchemeParam
} from './core/schemes/meta';
import type { SchemeId, ShuangpinScheme } from './core/schemes/types';
import {
  hasStoredSupabaseSession,
  isSupabaseConfigured
} from './core/sync/supabaseConfig';
import type { SyncAuthState } from './core/sync/syncService';

const AiSettingsModal = lazyWithRetry(() =>
  import('./components/AiSettingsModal').then((m) => ({ default: m.AiSettingsModal }))
);
const ArticleCatalogPopover = lazyWithRetry(() =>
  import('./components/ArticleCatalogPopover').then((m) => ({
    default: m.ArticleCatalogPopover
  }))
);
const ClassroomModal = lazyWithRetry(() =>
  import('./components/ClassroomModal').then((m) => ({ default: m.ClassroomModal }))
);
const ClinicalCountdownBanner = lazyWithRetry(() =>
  import('./components/ClinicalCountdownBanner').then((m) => ({
    default: m.ClinicalCountdownBanner
  }))
);
const ClinicalResultModal = lazyWithRetry(() =>
  import('./components/ClinicalResultModal').then((m) => ({
    default: m.ClinicalResultModal
  }))
);
const ContactModal = lazyWithRetry(() =>
  import('./components/ContactModal').then((m) => ({ default: m.ContactModal }))
);
const CustomSchemeModal = lazyWithRetry(() =>
  import('./components/CustomSchemeModal').then((m) => ({
    default: m.CustomSchemeModal
  }))
);
const DonateModal = lazyWithRetry(() =>
  import('./components/DonateModal').then((m) => ({ default: m.DonateModal }))
);
const MemoryModal = lazyWithRetry(() =>
  import('./components/MemoryModal').then((m) => ({ default: m.MemoryModal }))
);
const MistakeModal = lazyWithRetry(() =>
  import('./components/MistakeModal').then((m) => ({ default: m.MistakeModal }))
);
const OnboardingModal = lazyWithRetry(() =>
  import('./components/OnboardingModal').then((m) => ({ default: m.OnboardingModal }))
);
const ProfileModal = lazyWithRetry(() =>
  import('./components/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);
const ReportCardModal = lazyWithRetry(() =>
  import('./components/ReportCardModal').then((m) => ({ default: m.ReportCardModal }))
);
const SessionReportModal = lazyWithRetry(() =>
  import('./components/SessionReportModal').then((m) => ({
    default: m.SessionReportModal
  }))
);
const SyncModal = lazyWithRetry(() =>
  import('./components/SyncModal').then((m) => ({ default: m.SyncModal }))
);
const WeeklyBoardDrawer = lazyWithRetry(() =>
  import('./components/WeeklyBoardDrawer').then((m) => ({
    default: m.WeeklyBoardDrawer
  }))
);

const PREF_KEY = 'shuangpin_pulse_prefs_v1';

interface LocalPrefs {
  theme: 'light' | 'dark';
  schemeId: SchemeId;
  soundMode: SoundMode;
  hintMode: HintMode;
  hasSelectedScheme: boolean;
}

function getInitialUrlParams(): {
  schemeId: SchemeId | null;
  mode: 'clinical' | null;
} {
  try {
    const params = new URLSearchParams(window.location.search);
    const schemeId = resolveSchemeParam(params.get('scheme'));
    const mode = params.get('mode') === 'clinical' ? 'clinical' : null;
    return { schemeId, mode };
  } catch {
    return { schemeId: null, mode: null };
  }
}

function loadPrefs(): LocalPrefs {
  const urlScheme = getInitialUrlParams().schemeId;
  let base: LocalPrefs = {
    theme: 'light',
    schemeId: 'zrm',
    soundMode: 'mahjong',
    hintMode: 'hidden',
    hasSelectedScheme: false
  };
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalPrefs>;
      base = {
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        schemeId: parsed.schemeId || 'zrm',
        soundMode: normalizeSoundMode(parsed.soundMode),
        hintMode: parsed.hintMode || 'hidden',
        hasSelectedScheme: Boolean(parsed.hasSelectedScheme)
      };
    }
  } catch {
    // Ignore storage read errors
  }
  if (urlScheme) {
    return {
      ...base,
      schemeId: urlScheme,
      hasSelectedScheme: true
    };
  }
  return base;
}

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const [prefs, setPrefs] = useState<LocalPrefs>(loadPrefs);
  const [showOnboarding, setShowOnboarding] = useState(!prefs.hasSelectedScheme);

  const [archive, setArchive] = useState<UserArchive>(createDefaultArchive);
  const [archiveReady, setArchiveReady] = useState(false);
  const [byokConfig, setByokConfig] = useState<ByokConfig>(loadByokConfig);

  const [authState, setAuthState] = useState<SyncAuthState>(() => ({
    configured: isSupabaseConfigured(),
    user: null,
    session: null
  }));
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const [initialUrlParams] = useState(getInitialUrlParams);
  const [currentCategory, setCurrentCategory] = useState<CampCategory>('mixed');
  const [practiceMode, setPracticeMode] = useState<'practice' | 'clinical'>(() =>
    initialUrlParams.mode === 'clinical' ? 'clinical' : 'practice'
  );
  const [clinicalPassage, setClinicalPassage] = useState<ArticleItem | null>(null);
  const [clinicalPhase, setClinicalPhase] = useState<'idle' | 'running' | 'finished'>('idle');
  const [clinicalStartPerfMs, setClinicalStartPerfMs] = useState(0);
  const [clinicalRemainingSec, setClinicalRemainingSec] = useState(60);
  const [clinicalResult, setClinicalResult] = useState<ClinicalRunSummary | null>(null);
  const [clinicalSubmitState, setClinicalSubmitState] = useState<ClinicalSubmitState>({
    status: 'idle'
  });
  const [guestVerifyState, setGuestVerifyState] = useState<GuestVerifyState>({
    status: 'idle'
  });
  const [clinicalResultOpen, setClinicalResultOpen] = useState(false);
  const [weeklyBoardOpen, setWeeklyBoardOpen] = useState(false);
  const [boardRefreshNonce, setBoardRefreshNonce] = useState(0);
  const [syncClaimBanner, setSyncClaimBanner] = useState<string | null>(null);
  const [leaderboardProfile, setLeaderboardProfile] = useState<LeaderboardProfile | null>(null);
  const [leaderboardProfileLoaded, setLeaderboardProfileLoaded] = useState(false);
  const recentHistoryRef = useRef<RecentArticleHistory>(loadRecentArticleHistory());
  const [currentPresetArticle, setCurrentPresetArticle] = useState<ArticleItem>(() => {
    const { article, nextRecentIds } = pickNextArticleFromPool(MIXED_ARTICLES, {
      recentIds: recentHistoryRef.current.mixed
    });
    recentHistoryRef.current.mixed = nextRecentIds;
    saveRecentArticleHistory(recentHistoryRef.current);
    return article;
  });
  const [recentMixedIds, setRecentMixedIds] = useState<string[]>(
    () => recentHistoryRef.current.mixed
  );
  const [catalogOpen, setCatalogOpen] = useState(false);
  const catalogAnchorRef = useRef<HTMLDivElement | null>(null);
  const [desktopKeyboardVisible, setDesktopKeyboardVisible] = useState(true);
  const [mobileKeyboardVisible, setMobileKeyboardVisible] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );
  const [softKeyboardOpen, setSoftKeyboardOpen] = useState(false);
  const [viewportResizeNonce, setViewportResizeNonce] = useState(0);
  const imeWarningTimerRef = useRef<number | null>(null);
  const [customArticle, setCustomArticle] = useState<ArticleItem | null>(null);
  const [coachBanner, setCoachBanner] = useState<TrainingResult | null>(null);
  const [coachNoteExpanded, setCoachNoteExpanded] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [mentorTelemetry, setMentorTelemetry] = useState<DiagnosisTelemetryPayload | null>(null);
  const [mentorDiagnosis, setMentorDiagnosis] = useState<MentorDiagnosisCardData | null>(null);
  const [mentorLoading, setMentorLoading] = useState(false);

  const [loadedSchemes, setLoadedSchemes] = useState<
    Partial<Record<SchemeId, ShuangpinScheme>>
  >(() => ({ zrm: ZRM_SCHEME }));
  const [customSchemes, setCustomSchemes] = useState<CustomShuangpinScheme[]>(() =>
    loadCustomSchemes()
  );
  const customSchemesRef = useRef<CustomShuangpinScheme[]>(customSchemes);
  customSchemesRef.current = customSchemes;
  const [customSchemeModalOpen, setCustomSchemeModalOpen] = useState(false);

  const customRuntimeSchemes = useMemo(() => {
    const map: Record<string, ShuangpinScheme> = {};
    for (const cs of customSchemes) {
      map[cs.id] = customSchemeToRuntime(cs);
    }
    return map;
  }, [customSchemes]);
  const [pinyinReady, setPinyinReady] = useState(false);
  const parseTextToTokensRef = useRef<
    ((text: string, scheme: ShuangpinScheme) => TypingToken[]) | null
  >(null);
  const pendingKeysRef = useRef<string[]>([]);
  const soundModeRef = useRef<SoundMode>(prefs.soundMode);
  soundModeRef.current = prefs.soundMode;
  const cloudAuthStartedRef = useRef(false);
  const cloudAuthUnsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (isCustomSchemeId(prefs.schemeId)) {
      if (!customRuntimeSchemes[prefs.schemeId]) {
        setPrefs((p) => ({ ...p, schemeId: 'zrm' }));
      }
      return;
    }
    if (loadedSchemes[prefs.schemeId]) return;
    let active = true;
    void importWithRecovery(() => loadSchemeById(prefs.schemeId))
      .then((loaded) => {
        if (!active) return;
        setLoadedSchemes((prev) =>
          prev[loaded.id] ? prev : { ...prev, [loaded.id]: loaded }
        );
      })
      .catch(() => {
        if (active) showToastRef.current('双拼方案映射加载失败，请刷新重试');
      });
    return () => {
      active = false;
    };
  }, [customRuntimeSchemes, loadedSchemes, prefs.schemeId]);

  const scheme = useMemo<ShuangpinScheme>(() => {
    if (isCustomSchemeId(prefs.schemeId)) {
      const customRuntime = customRuntimeSchemes[prefs.schemeId];
      if (customRuntime) return customRuntime;
    }
    const cached = loadedSchemes[prefs.schemeId] || getCachedScheme(prefs.schemeId);
    if (cached) return cached;
    const meta = getSchemeMeta(prefs.schemeId);
    return {
      ...ZRM_SCHEME,
      id: meta.id,
      name: meta.name,
      shortName: meta.shortName,
      englishName: meta.englishName,
      usesSemicolon: meta.usesSemicolon
    };
  }, [customRuntimeSchemes, loadedSchemes, prefs.schemeId]);

  useEffect(() => {
    let active = true;
    void importWithRecovery(() => import('./core/pinyin/encoder'))
      .then((mod) => {
        if (!active) return;
        parseTextToTokensRef.current = mod.parseTextToTokens;
        setPinyinReady(true);
      })
      .catch(() => {
        if (active) showToastRef.current('拼音引擎加载失败，请刷新页面重试');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (initialUrlParams.mode !== 'clinical' || clinicalPassage) return;
    setClinicalPassage(buildClinicalPassage());
  }, [clinicalPassage, initialUrlParams.mode]);

  const currentArticle: ArticleItem = useMemo(() => {
    if (practiceMode === 'clinical') {
      return clinicalPassage || currentPresetArticle;
    }
    if (customArticle) return customArticle;
    return currentPresetArticle;
  }, [clinicalPassage, currentPresetArticle, customArticle, practiceMode]);

  const tokenizeText = useCallback(
    (text: string, targetScheme: ShuangpinScheme): TypingToken[] => {
      if (parseTextToTokensRef.current) {
        return parseTextToTokensRef.current(text, targetScheme);
      }
      return createPlaceholderTokens(text);
    },
    []
  );

  const tokens = useMemo(() => {
    if (!pinyinReady || !parseTextToTokensRef.current) {
      return createPlaceholderTokens(currentArticle.text);
    }
    return parseTextToTokensRef.current(currentArticle.text, scheme);
  }, [currentArticle.text, pinyinReady, scheme]);

  const findNextHanIdx = useCallback(
    (from: number, tokenList = tokens) => {
      let i = from;
      while (i < tokenList.length && !tokenList[i].isHan) i++;
      return i;
    },
    [tokens]
  );

  const [cursorIdx, setCursorIdx] = useState(() => findNextHanIdx(0, tokens));
  const [inputBuffer, setInputBuffer] = useState('');
  const [isSessionFinished, setIsSessionFinished] = useState(false);
  const [wrongIndices, setWrongIndices] = useState<Set<number>>(() => new Set());
  const [altReadingMap, setAltReadingMap] = useState<Map<number, string>>(() => new Map());
  const [shakeIdx, setShakeIdx] = useState<number | null>(null);
  const [shakeNonce, setShakeNonce] = useState(0);
  const [diagFeedback, setDiagFeedback] = useState<DiagFeedback | null>(null);
  const [imeWarning, setImeWarning] = useState('');
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(() => new Set());
  const [guideKeys, setGuideKeys] = useState<string[]>([]);
  const [zenActive, setZenActive] = useState(false);
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);

  const showToast = useCallback((msg: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  // Modal states
  const [reportOpen, setReportOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [classroomOpen, setClassroomOpen] = useState(false);
  const [mistakeOpen, setMistakeOpen] = useState(false);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [aiSettingsTab, setAiSettingsTab] = useState<'byok' | 'bridge'>('byok');
  const [aiUnavailableNotice, setAiUnavailableNotice] = useState<string | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncLoginContext, setSyncLoginContext] = useState<LoginContext>('default');
  const [syncClaimContext, setSyncClaimContext] = useState<LoginClaimContext | null>(null);
  const [posterOpen, setPosterOpen] = useState(false);
  const [posterSource, setPosterSource] = useState<'round' | 'archive'>('round');
  const [donateOpen, setDonateOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  const anyModalOpen =
    showOnboarding ||
    reportOpen ||
    clinicalResultOpen ||
    weeklyBoardOpen ||
    catalogOpen ||
    profileOpen ||
    memoryOpen ||
    classroomOpen ||
    mistakeOpen ||
    aiSettingsOpen ||
    syncOpen ||
    posterOpen ||
    donateOpen ||
    contactOpen ||
    customSchemeModalOpen;

  const [sessionMetrics, setSessionMetrics] = useState<{
    correct: number;
    wrong: number;
    chars: CharTiming[];
    wrongChars: string[];
    wpm: number;
    acc: number;
    elapsedMs: number;
    finishedAt: number;
  }>({
    correct: 0,
    wrong: 0,
    chars: [],
    wrongChars: [],
    wpm: 0,
    acc: 100,
    elapsedMs: 0,
    finishedAt: 0
  });
  const [sessionErrorSamples, setSessionErrorSamples] = useState<SessionErrorSample[]>([]);

  const sessionStartRef = useRef<number>(0);
  const wordStartRef = useRef<number>(performance.now());
  const firstKeyTsRef = useRef<number>(0);
  const pendingStartLatencyRef = useRef<number>(0);
  const sessionErrorSamplesRef = useRef<SessionErrorSample[]>([]);
  const lastWrongCharRef = useRef<string>('');
  const zenTimerRef = useRef<number | null>(null);
  const archiveRef = useRef<UserArchive>(archive);
  archiveRef.current = archive;
  const schemeIdRef = useRef<SchemeId>(prefs.schemeId);
  schemeIdRef.current = prefs.schemeId;

  const telemetryRef = useRef<{
    lastKeyTs: number | null;
    intervals: number[];
    blurCount: number;
  }>({
    lastKeyTs: null,
    intervals: [],
    blurCount: 0
  });
  const clinicalStartPerfRef = useRef<number>(0);
  const clinicalSessionIdRef = useRef<string | null>(null);
  const clinicalStartPromiseRef = useRef<Promise<{
    ok: boolean;
    sessionId?: string;
    error?: string;
  }> | null>(null);
  const clinicalServerStartedAtRef = useRef<number>(0);
  const clinicalFinishedRef = useRef<boolean>(false);
  const pendingClinicalSubmittingRef = useRef<boolean>(false);
  const guestSessionRef = useRef<{
    sessionId: string;
    claimToken: string;
    weekKey?: string;
  } | null>(null);
  const guestStartPromiseRef = useRef<Promise<GuestStartResult> | null>(null);
  const clinicalRunSeqRef = useRef<number>(0);
  const clinicalStatsRef = useRef<{
    correct: number;
    wrong: number;
    charCount: number;
    wrongChars: string[];
  }>({
    correct: 0,
    wrong: 0,
    charCount: 0,
    wrongChars: []
  });

  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  // Clean up deep-link query params (?scheme=... / ?mode=clinical) and notify user
  useEffect(() => {
    if (!initialUrlParams.schemeId && !initialUrlParams.mode) return;
    try {
      window.history.replaceState({}, '', window.location.pathname || '/');
    } catch {
      // Ignore history API errors
    }
    if (initialUrlParams.schemeId) {
      showToast(`已切换至「${getSchemeMeta(initialUrlParams.schemeId).name}」，直接开始练习`);
    } else if (initialUrlParams.mode === 'clinical') {
      showToast('已进入 60s 压测模式，敲击首键开始计时');
    }
  }, [initialUrlParams, showToast]);

  // Load IndexedDB archive on mount
  useEffect(() => {
    let active = true;
    void loadArchive().then((loaded) => {
      if (!active) return;
      setArchive(loaded);
      setArchiveReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Debounced IndexedDB persistence
  useEffect(() => {
    if (!archiveReady) return;
    const timer = window.setTimeout(() => {
      void saveArchive(archive);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [archive, archiveReady]);

  // Initialize Supabase auth & guest-to-cloud silent merge (lazy & non-blocking)
  const ensureCloudAuthReady = useCallback(() => {
    if (!isSupabaseConfigured() || cloudAuthStartedRef.current) return;
    cloudAuthStartedRef.current = true;

    void importWithRecovery(() =>
      Promise.all([
        import('./core/sync/syncService'),
        import('./core/leaderboard/clinicalService')
      ])
    )
      .then(([syncMod, clinicalMod]) => {
      const syncUser = async (state: SyncAuthState) => {
        setAuthState(state);
        if (state.user) {
          if (state.user.email) {
            syncMod.saveLastLoginEmail(state.user.email);
          }
          setSyncing(true);
          const localSnapshot: UserArchive = {
            ...archiveRef.current,
            customSchemes: customSchemesRef.current
          };
          const [res, lbRes] = await Promise.all([
            syncMod.pullAndMergeArchive(state.user.id, localSnapshot),
            clinicalMod.fetchLeaderboardProfile(state.user.id)
          ]);
          setSyncing(false);
          if (res.synced) {
            setArchive(res.archive);
            const syncedCustom = res.archive.customSchemes || [];
            saveCustomSchemes(syncedCustom);
            setCustomSchemes(syncedCustom);
            setLastSyncedAt(Date.now());
          }
          let activeProfile = lbRes.ok ? lbRes.profile : null;
          if (lbRes.ok) {
            setLeaderboardProfile(activeProfile);
          }
          setLeaderboardProfileLoaded(true);

          const pendingCallsign = clinicalMod.loadPendingCallsign();
          const claimOutcome = await clinicalMod.executePendingGuestClaim({
            lockRef: pendingClinicalSubmittingRef
          });

          if (pendingCallsign) {
            clinicalMod.clearPendingCallsign();
            if (!activeProfile?.callsign || claimOutcome.outcome === 'claimed') {
              const upsertRes = await clinicalMod.upsertLeaderboardCallsign({
                userId: state.user.id,
                callsign: pendingCallsign,
                schemeId: schemeIdRef.current,
                showOnBoard: activeProfile?.show_on_board ?? true
              });
              if (upsertRes.ok && upsertRes.profile) {
                activeProfile = upsertRes.profile;
                setLeaderboardProfile(upsertRes.profile);
                setBoardRefreshNonce((n) => n + 1);
              }
            }
          }

          if (claimOutcome.outcome === 'claimed') {
            setBoardRefreshNonce((n) => n + 1);
            setClinicalSubmitState({ status: 'recorded', eligible: true });
            setGuestVerifyState({ status: 'idle' });
            if (!activeProfile?.callsign) {
              setSyncClaimBanner(
                '本轮 60s 压测成绩已正式认领！请先设置 2–16 字代号，保存后即刻展示于本周稳健榜。'
              );
              setSyncOpen(true);
              showToast('本轮 60s 成绩已认领，请设置 2–16 字代号以上榜');
            } else {
              setSyncClaimBanner(null);
              showToast(
                `登录成功，本轮 60s 成绩已以「${activeProfile.callsign}」计入本周稳健榜`
              );
            }
          } else if (claimOutcome.outcome === 'expired') {
            showToast(
              '上一轮认领凭证已过期（15 分钟内有效），再打一轮 60s 即可直接入榜'
            );
          } else if (claimOutcome.outcome === 'error') {
            showToast(claimOutcome.result?.error || '认领本轮成绩失败，请稍后重试');
          }
        } else {
          setLeaderboardProfile(null);
          setLeaderboardProfileLoaded(false);
          setSyncClaimBanner(null);
        }
      };

      void syncMod.getInitialAuthState().then(syncUser);
      cloudAuthUnsubRef.current = syncMod.subscribeAuthChange((nextState) => {
        void syncUser(nextState);
      });
    })
      .catch(() => {
        cloudAuthStartedRef.current = false;
        setSyncing(false);
        showToast('云同步服务加载失败，可继续本地练习');
      });
  }, [showToast]);

  useEffect(() => {
    if (!archiveReady || !isSupabaseConfigured()) return;
    const shouldAutoInit =
      hasStoredSupabaseSession() ||
      hasPendingGuestClaim() ||
      hasPendingCallsign() ||
      initialUrlParams.mode === 'clinical';
    if (!shouldAutoInit) return;

    const scheduleIdle =
      typeof window.requestIdleCallback === 'function'
        ? (cb: () => void) => window.requestIdleCallback(cb, { timeout: 2000 })
        : (cb: () => void) => window.setTimeout(cb, 1000);

    const handle = scheduleIdle(() => {
      ensureCloudAuthReady();
    });

    return () => {
      if (
        typeof window.cancelIdleCallback === 'function' &&
        typeof window.requestIdleCallback === 'function'
      ) {
        window.cancelIdleCallback(handle);
      } else {
        window.clearTimeout(handle);
      }
    };
  }, [archiveReady, ensureCloudAuthReady, initialUrlParams.mode]);

  useEffect(() => {
    return () => {
      if (cloudAuthUnsubRef.current) {
        cloudAuthUnsubRef.current();
        cloudAuthUnsubRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', prefs.theme);
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage write errors
    }
  }, [prefs]);

  const triggerZen = useCallback((active: boolean) => {
    if (zenTimerRef.current) {
      window.clearTimeout(zenTimerRef.current);
      zenTimerRef.current = null;
    }
    if (active) {
      setZenActive(true);
      zenTimerRef.current = window.setTimeout(() => setZenActive(false), 2600);
    } else {
      setZenActive(false);
    }
  }, []);

  const resetClinicalTracking = useCallback(() => {
    clinicalRunSeqRef.current += 1;
    telemetryRef.current = { lastKeyTs: null, intervals: [], blurCount: 0 };
    clinicalStartPerfRef.current = 0;
    clinicalSessionIdRef.current = null;
    clinicalStartPromiseRef.current = null;
    guestSessionRef.current = null;
    guestStartPromiseRef.current = null;
    clinicalServerStartedAtRef.current = 0;
    clinicalFinishedRef.current = false;
    clinicalStatsRef.current = {
      correct: 0,
      wrong: 0,
      charCount: 0,
      wrongChars: []
    };
    setClinicalPhase('idle');
    setClinicalStartPerfMs(0);
    setClinicalRemainingSec(60);
    setClinicalResult(null);
    setClinicalSubmitState({ status: 'idle' });
    setGuestVerifyState({ status: 'idle' });
    setClinicalResultOpen(false);
  }, []);

  const resetTypingState = useCallback(
    (nextTokens = tokens) => {
      teacherAudio.stop();
      triggerZen(false);
      setCursorIdx(findNextHanIdx(0, nextTokens));
      setInputBuffer('');
      setIsSessionFinished(false);
      setWrongIndices(new Set());
      setAltReadingMap(new Map());
      setShakeIdx(null);
      setDiagFeedback(null);
      setGuideKeys([]);
      setImeWarning('');
      setCatalogOpen(false);
      setReportOpen(false);
      lastWrongCharRef.current = '';
      sessionStartRef.current = 0;
      wordStartRef.current = performance.now();
      firstKeyTsRef.current = 0;
      pendingStartLatencyRef.current = 0;
      sessionErrorSamplesRef.current = [];
      setSessionErrorSamples([]);
      setMentorTelemetry(null);
      setMentorDiagnosis(null);
      setMentorLoading(false);
      setSessionMetrics({
        correct: 0,
        wrong: 0,
        chars: [],
        wrongChars: [],
        wpm: 0,
        acc: 100,
        elapsedMs: 0,
        finishedAt: 0
      });
      resetClinicalTracking();
    },
    [findNextHanIdx, resetClinicalTracking, tokens, triggerZen]
  );

  const loadCategory = useCallback(
    (cat: CampCategory) => {
      const applyArticle = (article: ArticleItem, nextRecentIds: string[]) => {
        recentHistoryRef.current[cat] = nextRecentIds;
        saveRecentArticleHistory(recentHistoryRef.current);
        if (cat === 'mixed') {
          setRecentMixedIds(nextRecentIds);
        }

        setPracticeMode('practice');
        setCustomArticle(null);
        setCoachBanner(null);
        setCurrentCategory(cat);
        setCurrentPresetArticle(article);
        const nextTokens = tokenizeText(article.text, scheme);
        resetTypingState(nextTokens);
      };

      if (cat === 'mixed') {
        const { article, nextRecentIds } = pickNextArticleFromPool(MIXED_ARTICLES, {
          currentId: currentPresetArticle.id,
          currentTopic: currentPresetArticle.topic,
          recentIds: recentHistoryRef.current.mixed || []
        });
        applyArticle(article, nextRecentIds);
        return;
      }

      void importWithRecovery(() => import('./core/corpus/campCorpus'))
        .then(({ SPECIALIZED_CORPUS }) => {
          const pool = SPECIALIZED_CORPUS[cat] || MIXED_ARTICLES;
          const { article, nextRecentIds } = pickNextArticleFromPool(pool, {
            currentId: currentPresetArticle.id,
            currentTopic: currentPresetArticle.topic,
            recentIds: recentHistoryRef.current[cat] || []
          });
          applyArticle(article, nextRecentIds);
        })
        .catch(() => {
          showToast('专项语料加载失败，请稍后重试');
        });
    },
    [
      currentPresetArticle.id,
      currentPresetArticle.topic,
      resetTypingState,
      scheme,
      showToast,
      tokenizeText
    ]
  );

  const handleSelectMixedArticle = useCallback(
    (article: ArticleItem) => {
      const nextRecent = markArticleVisited(recentHistoryRef.current.mixed, article.id);
      recentHistoryRef.current.mixed = nextRecent;
      saveRecentArticleHistory(recentHistoryRef.current);
      setRecentMixedIds(nextRecent);

      setPracticeMode('practice');
      setCustomArticle(null);
      setCoachBanner(null);
      setCurrentCategory('mixed');
      setCurrentPresetArticle(article);
      setCatalogOpen(false);
      resetTypingState(tokenizeText(article.text, scheme));
    },
    [resetTypingState, scheme, tokenizeText]
  );

  const enterClinicalMode = useCallback(
    (freshPassage = true) => {
      ensureCloudAuthReady();
      const passage =
        !freshPassage && clinicalPassage ? clinicalPassage : buildClinicalPassage();
      setPracticeMode('clinical');
      setClinicalPassage(passage);
      setCustomArticle(null);
      setCoachBanner(null);
      setWeeklyBoardOpen(false);
      const nextTokens = tokenizeText(passage.text, scheme);
      resetTypingState(nextTokens);
    },
    [clinicalPassage, ensureCloudAuthReady, resetTypingState, scheme, tokenizeText]
  );

  const exitClinicalMode = useCallback(() => {
    setPracticeMode('practice');
    resetTypingState(tokenizeText(currentPresetArticle.text, scheme));
  }, [currentPresetArticle.text, resetTypingState, scheme, tokenizeText]);

  const handleSelectScheme = useCallback(
    (id: SchemeId) => {
      setPrefs((p) => ({ ...p, schemeId: id, hasSelectedScheme: true }));
      setShowOnboarding(false);
      if (isCustomSchemeId(id)) {
        const customRuntime = customRuntimeSchemes[id];
        if (customRuntime) {
          const nextTokens = tokenizeText(currentArticle.text, customRuntime);
          resetTypingState(nextTokens);
          showToast(`已切换至自定义方案「${customRuntime.name}」`);
        }
        return;
      }
      void importWithRecovery(() => loadSchemeById(id))
        .then((nextScheme) => {
          setLoadedSchemes((prev) =>
            prev[nextScheme.id] ? prev : { ...prev, [nextScheme.id]: nextScheme }
          );
          const nextTokens = tokenizeText(currentArticle.text, nextScheme);
          resetTypingState(nextTokens);
          showToast(`已切换至「${nextScheme.name}」`);
        })
        .catch(() => {
          showToast('切换方案失败，请刷新页面重试');
        });
    },
    [currentArticle.text, customRuntimeSchemes, resetTypingState, showToast, tokenizeText]
  );

  const handleSaveCustomScheme = useCallback(
    (saved: CustomShuangpinScheme, nextList: CustomShuangpinScheme[]) => {
      saveCustomSchemes(nextList);
      setCustomSchemes(nextList);
      const nextRuntime = customSchemeToRuntime(saved);
      setPrefs((p) => ({
        ...p,
        schemeId: nextRuntime.id,
        hasSelectedScheme: true
      }));
      setShowOnboarding(false);
      setCustomSchemeModalOpen(false);
      const nextTokens = tokenizeText(currentArticle.text, nextRuntime);
      resetTypingState(nextTokens);

      const now = Date.now();
      const nextDeleted = { ...(archiveRef.current.deletedCustomSchemeIds || {}) };
      delete nextDeleted[saved.id];
      const updatedArchive: UserArchive = {
        ...archiveRef.current,
        updatedAt: now,
        customSchemes: nextList,
        deletedCustomSchemeIds: nextDeleted
      };
      setArchive(updatedArchive);
      void saveArchive(updatedArchive);

      if (authState.user) {
        const userId = authState.user.id;
        void import('./core/sync/syncService')
          .then(({ pushArchive }) =>
            pushArchive(userId, updatedArchive).then((ok) => {
              if (ok) {
                setLastSyncedAt(Date.now());
                showToast(`已保存并云端同步「${saved.name}」`);
              } else {
                showToast(`已保存并启用「${saved.name}」（云端同步稍后重试）`);
              }
            })
          )
          .catch(() => {
            showToast(`已保存并启用「${saved.name}」`);
          });
      } else {
        showToast(`已保存并启用「${saved.name}」`);
      }
    },
    [authState.user, currentArticle.text, resetTypingState, showToast, tokenizeText]
  );

  const handleDeleteCustomScheme = useCallback(
    (id: string) => {
      const nextList = deleteCustomScheme(customSchemes, id);
      saveCustomSchemes(nextList);
      setCustomSchemes(nextList);

      const now = Date.now();
      const updatedArchive: UserArchive = {
        ...archiveRef.current,
        updatedAt: now,
        customSchemes: nextList,
        deletedCustomSchemeIds: {
          ...(archiveRef.current.deletedCustomSchemeIds || {}),
          [id]: now
        }
      };
      setArchive(updatedArchive);
      void saveArchive(updatedArchive);

      if (authState.user) {
        const userId = authState.user.id;
        void import('./core/sync/syncService')
          .then(({ pushArchive }) =>
            pushArchive(userId, updatedArchive).then((ok) => {
              if (ok) setLastSyncedAt(Date.now());
            })
          )
          .catch(() => {});
      }

      if (prefs.schemeId === id) {
        setPrefs((p) => ({ ...p, schemeId: 'zrm' }));
        const nextTokens = tokenizeText(currentArticle.text, ZRM_SCHEME);
        resetTypingState(nextTokens);
        showToast('已删除自定义方案，已平滑切回自然码');
      } else {
        showToast('已删除自定义方案');
      }
    },
    [authState.user, currentArticle.text, customSchemes, prefs.schemeId, resetTypingState, showToast, tokenizeText]
  );

  const handleExportCustomScheme = useCallback(
    (cs: CustomShuangpinScheme) => {
      const json = exportCustomSchemeJson(cs);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${cs.id}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`已导出「${cs.name}」配置 JSON`);
    },
    [showToast]
  );

  const handleRunTargetedTraining = useCallback(async () => {
    setAiLoading(true);
    try {
      const { generateTargetedTraining } = await importWithRecovery(() =>
        import('./core/ai/router')
      );
      const response = await generateTargetedTraining({
        archive: archiveRef.current,
        scheme,
        byokConfig,
        accessToken: authState.session?.access_token
      });

      if (!response.ok) {
        setProfileOpen(false);
        setReportOpen(false);
        setAiUnavailableNotice(response.message);
        setAiSettingsTab('byok');
        setAiSettingsOpen(true);
        return;
      }

      const result = response.result;
      const nextArticle: ArticleItem = {
        id: `ai-${Date.now()}`,
        topic: 'tech',
        topicLabel: '靶向特训',
        title: result.title,
        focus: result.focus,
        text: result.text
      };

      setAiUnavailableNotice(null);
      setPracticeMode('practice');
      setCustomArticle(nextArticle);
      setCoachBanner(result);
      setCoachNoteExpanded(true);

      if (result.comment) {
        const today = getTodayStr();
        setArchive((prev) => ({
          ...prev,
          updatedAt: Date.now(),
          aiMemos: [
            { date: today, text: result.comment },
            ...prev.aiMemos
          ].slice(0, 30)
        }));
      }

      const nextTokens = tokenizeText(nextArticle.text, scheme);
      resetTypingState(nextTokens);
      setProfileOpen(false);
      setReportOpen(false);

      if (result.source === 'byok') {
        showToast('已由你的专属 AI Key 生成靶向短文');
      } else {
        showToast(
          typeof result.remainingQuota === 'number'
            ? `AI 靶向特训已载入（今日免费剩余 ${result.remainingQuota} 次）`
            : 'AI 靶向特训已载入'
        );
      }
    } catch (err) {
      if (isChunkLoadError(err) && tryReloadForStaleChunk()) {
        return;
      }
      showToast('靶向特训生成失败，请稍后重试');
    } finally {
      setAiLoading(false);
    }
  }, [
    authState.session?.access_token,
    byokConfig,
    resetTypingState,
    scheme,
    showToast,
    tokenizeText
  ]);

  const flashKey = useCallback((k: string) => {
    setPressedKeys((prev) => new Set(prev).add(k));
    window.setTimeout(() => {
      setPressedKeys((prev) => {
        const next = new Set(prev);
        next.delete(k);
        return next;
      });
    }, 120);
  }, []);

  const handleLetterKey = useCallback(
    (key: string) => {
      if (isSessionFinished || cursorIdx >= tokens.length) return;
      const target = tokens[cursorIdx];
      if (!target || !target.isHan) return;

      if (!pinyinReady || !target.code) {
        if (pendingKeysRef.current.length < 20) {
          pendingKeysRef.current.push(key);
        }
        return;
      }

      if (sessionStartRef.current === 0) {
        sessionStartRef.current = performance.now();
      }
      if (practiceMode === 'clinical' && clinicalPhase === 'idle') {
        const startedAt = performance.now();
        clinicalStartPerfRef.current = startedAt;
        clinicalFinishedRef.current = false;
        setClinicalStartPerfMs(startedAt);
        setClinicalPhase('running');
        setClinicalRemainingSec(60);
        if (authState.user) {
          const p = import('./core/leaderboard/clinicalService')
            .then(({ startClinicalSession }) =>
              startClinicalSession(scheme.id, scheme.name).then((res) => {
                if (res.ok && res.sessionId) {
                  clinicalSessionIdRef.current = res.sessionId;
                  clinicalServerStartedAtRef.current = Date.now();
                }
                return res;
              })
            )
            .catch(() => ({ ok: false, error: '云端压测会话启动失败' }));
          clinicalStartPromiseRef.current = p;
        } else if (authState.configured) {
          const runSeq = clinicalRunSeqRef.current;
          const p = import('./core/leaderboard/clinicalService')
            .then(({ startGuestClinicalSession }) =>
              startGuestClinicalSession(scheme.id, scheme.name).then((res) => {
                if (
                  clinicalRunSeqRef.current === runSeq &&
                  res.ok &&
                  res.sessionId &&
                  res.claimToken
                ) {
                  guestSessionRef.current = {
                    sessionId: res.sessionId,
                    claimToken: res.claimToken,
                    weekKey: res.weekKey
                  };
                  clinicalServerStartedAtRef.current = Date.now();
                }
                return res;
              })
            )
            .catch(() => ({ ok: false, error: '匿名压测锁分启动失败' }));
          guestStartPromiseRef.current = p;
        }
      }
      triggerZen(true);
      flashKey(key);
      setImeWarning('');

      const nextBuffer = inputBuffer + key;
      if (nextBuffer.length === 1) {
        const key1Ts = performance.now();
        firstKeyTsRef.current = key1Ts;
        pendingStartLatencyRef.current = Math.max(
          0,
          Math.round(key1Ts - wordStartRef.current)
        );
        playKeySound(prefs.soundMode, 'initial', key);
        setInputBuffer(nextBuffer);
        return;
      }

      const typedCode = nextBuffer.slice(0, 2);
      const key2Ts = performance.now();
      const elapsedMs = Math.round(key2Ts - wordStartRef.current);
      const startLatency =
        pendingStartLatencyRef.current > 0
          ? pendingStartLatencyRef.current
          : Math.round(elapsedMs * 0.6);
      const intraLatency =
        firstKeyTsRef.current > 0
          ? Math.max(0, Math.round(key2Ts - firstKeyTsRef.current))
          : Math.round(elapsedMs * 0.4);
      const matched = target.validReadings.find((r) => r.code === typedCode);
      const now = Date.now();

      if (matched) {
        playKeySound(prefs.soundMode, 'final', key);
        teacherAudio.stop();

        const wasWrongBefore = wrongIndices.has(cursorIdx);
        const nextCorrect = sessionMetrics.correct + (wasWrongBefore ? 0 : 1);
        const nextChars = [
          ...sessionMetrics.chars,
          {
            char: target.char,
            code: matched.code,
            ms: elapsedMs,
            startLatency,
            intraLatency
          }
        ];
        const totalTried = nextCorrect + sessionMetrics.wrong;
        const acc =
          totalTried > 0 ? Math.round((nextCorrect / totalTried) * 100) : 100;
        const elapsedSessionMs = Math.max(
          0,
          Math.round(performance.now() - sessionStartRef.current)
        );
        const mins = Math.max(elapsedSessionMs / 60000, 0.02);
        const wpm = Math.round(nextChars.length / mins);

        const nextIdx = findNextHanIdx(cursorIdx + 1);
        const finished = practiceMode === 'practice' && nextIdx >= tokens.length;

        setSessionMetrics((prev) => ({
          ...prev,
          correct: nextCorrect,
          chars: nextChars,
          acc,
          wpm,
          ...(finished ? { elapsedMs: elapsedSessionMs, finishedAt: now } : {})
        }));

        if (practiceMode === 'clinical') {
          clinicalStatsRef.current.correct = nextCorrect;
          clinicalStatsRef.current.charCount = nextChars.length;
        }

        setArchive((prev) => {
          const schemeStats = { ...(prev.keyStatsByScheme[scheme.id] || {}) };
          for (const chKey of [typedCode[0], typedCode[1]]) {
            const old = schemeStats[chKey] || {
              ok: 0,
              err: 0,
              totalMs: 0,
              count: 0
            };
            schemeStats[chKey] = {
              ok: old.ok + 1,
              err: old.err,
              totalMs: old.totalMs + Math.min(elapsedMs * 0.5, 4000),
              count: old.count + 1
            };
          }

          const nextCharMemory = { ...prev.charMemory };
          if (!wasWrongBefore) {
            nextCharMemory[target.char] = updateCharMemoryOnResult(
              prev.charMemory[target.char],
              {
                isOk: true,
                tonePy: target.tonePinyin || target.pinyin,
                code: target.code,
                now
              }
            );
          }

          let nextSessionLogs = prev.sessionLogs;
          let nextDailyHistory = prev.dailyHistory;
          const nextPhonetic = { ...prev.phoneticDiagStats };
          const nextMotorByScheme = { ...prev.motorDiagStatsByScheme };

          if (!wasWrongBefore) {
            if (['in', 'ing', 'en', 'eng', 'an', 'ang'].includes(target.final)) {
              const cur = nextPhonetic.nasal || { count: 0, examples: [] };
              if (cur.count > 0) {
                nextPhonetic.nasal = {
                  ...cur,
                  recentCorrectStreak: (cur.recentCorrectStreak || 0) + 1
                };
              }
            }
            if (['z', 'c', 's', 'zh', 'ch', 'sh'].includes(target.initial)) {
              const cur = nextPhonetic.retroflex || { count: 0, examples: [] };
              if (cur.count > 0) {
                nextPhonetic.retroflex = {
                  ...cur,
                  recentCorrectStreak: (cur.recentCorrectStreak || 0) + 1
                };
              }
            }
            if (['n', 'l', 'f', 'h'].includes(target.initial)) {
              const cur = nextPhonetic.nlfh || { count: 0, examples: [] };
              if (cur.count > 0) {
                nextPhonetic.nlfh = {
                  ...cur,
                  recentCorrectStreak: (cur.recentCorrectStreak || 0) + 1
                };
              }
            }
            if (!target.initial) {
              const schemeMotor = {
                ...(nextMotorByScheme[scheme.id] || createEmptyMotorStats())
              };
              const curZero = schemeMotor.zero_initial || { count: 0, examples: [] };
              if (curZero.count > 0) {
                schemeMotor.zero_initial = {
                  ...curZero,
                  recentCorrectStreak: (curZero.recentCorrectStreak || 0) + 1
                };
                nextMotorByScheme[scheme.id] = schemeMotor;
              }
            }
          }

          if (finished) {
            const logEntry: SessionLogEntry = {
              sessionId: createSessionId(),
              date: getTodayStr(new Date(now)),
              schemeId: scheme.id,
              chars: nextChars.length,
              correct: nextCorrect,
              wrong: sessionMetrics.wrong,
              wpm,
              finishedAt: now
            };
            nextSessionLogs = [logEntry, ...prev.sessionLogs].slice(0, 500);
            nextDailyHistory = rebuildDailyHistoryFromSessions(
              nextSessionLogs,
              prev.dailyHistory
            );
          }

          const updated: UserArchive = {
            ...prev,
            updatedAt: now,
            phoneticDiagStats: nextPhonetic,
            motorDiagStatsByScheme: nextMotorByScheme,
            keyStatsByScheme: {
              ...prev.keyStatsByScheme,
              [scheme.id]: schemeStats
            },
            charMemory: nextCharMemory,
            sessionLogs: nextSessionLogs,
            dailyHistory: nextDailyHistory
          };

          if (finished && authState.user) {
            const userId = authState.user.id;
            void import('./core/sync/syncService')
              .then(({ pushArchive }) =>
                pushArchive(userId, updated).then((ok) => {
                  if (ok) setLastSyncedAt(Date.now());
                })
              )
              .catch(() => {
                // Ignore background sync failure; local IndexedDB copy is preserved
              });
          }

          return updated;
        });

        if (matched.code !== target.code) {
          setAltReadingMap((prev) => new Map(prev).set(cursorIdx, matched.tonePy));
          setDiagFeedback({
            badge: '多音字通融',
            badgeClass: 'badge-habit',
            title: `${target.char} · 按「${matched.tonePy}」通过`,
            tip:
              target.contextLocked && target.contextPhrase
                ? `在「${target.contextPhrase}」语境中推荐读「${
                    target.tonePinyin || target.pinyin
                  }」[${target.code.toUpperCase()}]`
                : `本句语境推荐读「${target.tonePinyin || target.pinyin}」[${target.code.toUpperCase()}]`
          });
        } else {
          setDiagFeedback(null);
        }

        setGuideKeys([]);
        setInputBuffer('');
        setCursorIdx(nextIdx);
        wordStartRef.current = performance.now();
        firstKeyTsRef.current = 0;
        pendingStartLatencyRef.current = 0;

        if (finished) {
          playCompletionChime(prefs.soundMode);
          setIsSessionFinished(true);
          setSessionErrorSamples([...sessionErrorSamplesRef.current]);
          triggerZen(false);
          setReportOpen(true);
          setMentorTelemetry(null);
          setMentorDiagnosis(null);
          setMentorLoading(true);

          void Promise.all([
            import('./core/diagnosis/kinetics'),
            import('./core/ai/telemetry'),
            import('./core/ai/mentorRouter')
          ])
            .then(([kineticsMod, telemetryMod, mentorMod]) => {
              const kinetics = kineticsMod.analyzeSessionKinetics(nextChars);
              const telemetryPayload = telemetryMod.buildDiagnosisTelemetry({
                archive: archiveRef.current,
                scheme,
                wpm,
                acc,
                charCount: nextChars.length,
                wrongCount: sessionMetrics.wrong,
                kinetics,
                errorSamples: sessionErrorSamplesRef.current,
                now
              });
              setMentorTelemetry(telemetryPayload);
              return mentorMod.runMentorDiagnosis({
                telemetry: telemetryPayload,
                scheme,
                byokConfig,
                accessToken: authState.session?.access_token
              });
            })
            .then((card) => {
              setMentorDiagnosis(card);
            })
            .catch((err) => {
              if (isChunkLoadError(err) && tryReloadForStaleChunk()) {
                return;
              }
              showToast('诊断模块加载失败，可稍后刷新重试');
            })
            .finally(() => {
              setMentorLoading(false);
            });
        }
      } else {
        playKeySound(prefs.soundMode, 'error', key);
        setWrongIndices((prev) => new Set(prev).add(cursorIdx));

        const diag = diagnoseError(target, typedCode, scheme);
        const dimMeta = getDimensionMeta(scheme)[diag.dimension];
        sessionErrorSamplesRef.current = [
          ...sessionErrorSamplesRef.current,
          {
            char: target.char,
            expectedCode: target.code,
            typedCode,
            pinyin: target.pinyin,
            rootCause: diag.dimension,
            rootCauseName: dimMeta?.name || diag.badge
          }
        ].slice(0, 24);
        setDiagFeedback({
          badge: diag.badge,
          badgeClass: diag.badgeClass,
          title: diag.title,
          tip: diag.tip
        });

        const nextWrong = sessionMetrics.wrong + 1;
        const totalTried = sessionMetrics.correct + nextWrong;
        const acc =
          totalTried > 0 ? Math.round((sessionMetrics.correct / totalTried) * 100) : 100;

        setSessionMetrics((prev) => ({
          ...prev,
          wrong: nextWrong,
          acc,
          wrongChars: prev.wrongChars.includes(target.char)
            ? prev.wrongChars
            : [...prev.wrongChars, target.char]
        }));

        if (practiceMode === 'clinical') {
          clinicalStatsRef.current.wrong = nextWrong;
          if (!clinicalStatsRef.current.wrongChars.includes(target.char)) {
            clinicalStatsRef.current.wrongChars = [
              ...clinicalStatsRef.current.wrongChars,
              target.char
            ];
          }
        }

        setArchive((prev) => {
          const schemeStats = { ...(prev.keyStatsByScheme[scheme.id] || {}) };
          for (const chKey of [target.code[0], target.code[1]]) {
            const old = schemeStats[chKey] || {
              ok: 0,
              err: 0,
              totalMs: 0,
              count: 0
            };
            schemeStats[chKey] = {
              ok: old.ok,
              err: old.err + 1,
              totalMs: old.totalMs + Math.min(elapsedMs * 0.5, 4000),
              count: old.count + 1
            };
          }

          const isPhonetic = (PHONETIC_DIMS as string[]).includes(diag.dimension);
          const nextPhonetic = { ...prev.phoneticDiagStats };
          const nextMotorByScheme = { ...prev.motorDiagStatsByScheme };

          if (isPhonetic) {
            const dim = diag.dimension as PhoneticDimKey;
            const cur = nextPhonetic[dim] || { count: 0, examples: [] };
            const examples = cur.examples.includes(diag.exampleLabel)
              ? cur.examples
              : [diag.exampleLabel, ...cur.examples].slice(0, 8);
            nextPhonetic[dim] = {
              count: cur.count + 1,
              examples,
              lastErrorAt: now,
              recentCorrectStreak: 0
            };
          } else {
            const dim = diag.dimension as MotorDimKey;
            const schemeMotor = {
              ...(nextMotorByScheme[scheme.id] || createEmptyMotorStats())
            };
            const cur = schemeMotor[dim] || { count: 0, examples: [] };
            const examples = cur.examples.includes(diag.exampleLabel)
              ? cur.examples
              : [diag.exampleLabel, ...cur.examples].slice(0, 8);
            schemeMotor[dim] = {
              count: cur.count + 1,
              examples,
              lastErrorAt: now,
              recentCorrectStreak: 0
            };
            nextMotorByScheme[scheme.id] = schemeMotor;
          }

          return {
            ...prev,
            updatedAt: now,
            phoneticDiagStats: nextPhonetic,
            motorDiagStatsByScheme: nextMotorByScheme,
            keyStatsByScheme: {
              ...prev.keyStatsByScheme,
              [scheme.id]: schemeStats
            },
            charMemory: {
              ...prev.charMemory,
              [target.char]: updateCharMemoryOnResult(
                prev.charMemory[target.char],
                {
                  isOk: false,
                  tonePy: target.tonePinyin || target.pinyin,
                  code: target.code,
                  now
                }
              )
            }
          };
        });

        lastWrongCharRef.current = target.char;
        teacherAudio.speakTwiceImmediate(target.char);

        setGuideKeys([target.code[0], target.code[1]]);
        setInputBuffer('');
        setShakeIdx(cursorIdx);
        setShakeNonce((n) => n + 1);
      }
    },
    [
      authState.configured,
      authState.session?.access_token,
      authState.user,
      byokConfig,
      clinicalPhase,
      cursorIdx,
      findNextHanIdx,
      flashKey,
      inputBuffer,
      isSessionFinished,
      pinyinReady,
      practiceMode,
      prefs.soundMode,
      scheme,
      sessionMetrics,
      tokens,
      triggerZen,
      wrongIndices
    ]
  );

  useEffect(() => {
    if (!pinyinReady || pendingKeysRef.current.length === 0) return;
    const currentTok = tokens[cursorIdx];
    if (!currentTok || !currentTok.isHan || !currentTok.code) return;
    const nextKey = pendingKeysRef.current.shift();
    if (nextKey) {
      handleLetterKey(nextKey);
    }
  }, [cursorIdx, handleLetterKey, inputBuffer, pinyinReady, tokens]);

  const cycleHintMode = useCallback(() => {
    const order: HintMode[] = ['hidden', 'current', 'all'];
    setPrefs((p) => ({
      ...p,
      hintMode: order[(order.indexOf(p.hintMode) + 1) % order.length]
    }));
  }, []);

  const cycleSoundMode = useCallback(() => {
    unlockAudioContext();
    setPrefs((p) => {
      const idx = SOUND_MODE_ORDER.indexOf(p.soundMode);
      const next = SOUND_MODE_ORDER[(idx + 1) % SOUND_MODE_ORDER.length];
      if (next !== 'mute') {
        void preloadSoundPack(next).then(() => playKeySound(next, 'final', 'j'));
      }
      return { ...p, soundMode: next };
    });
  }, []);

  const replayVoice = useCallback(() => {
    teacherAudio.unlock();
    const currentTok = tokens[cursorIdx];
    const ch =
      lastWrongCharRef.current ||
      (currentTok && currentTok.isHan ? currentTok.char : '');
    if (ch) teacherAudio.speakTwiceImmediate(ch);
  }, [cursorIdx, tokens]);

  const finishClinicalRun = useCallback(async () => {
    if (clinicalFinishedRef.current) return;
    clinicalFinishedRef.current = true;

    setClinicalPhase('finished');
    setClinicalRemainingSec(0);
    setIsSessionFinished(true);
    triggerZen(false);
    teacherAudio.stop();
    playCompletionChime(prefs.soundMode);

    let clinicalMod: typeof import('./core/leaderboard/clinicalService');
    let syncMod: typeof import('./core/sync/syncService');
    try {
      [clinicalMod, syncMod] = await importWithRecovery(() =>
        Promise.all([
          import('./core/leaderboard/clinicalService'),
          import('./core/sync/syncService')
        ])
      );
    } catch {
      const stats = clinicalStatsRef.current;
      const totalTried = stats.correct + stats.wrong;
      const accuracy =
        totalTried > 0 ? Number(((stats.correct / totalTried) * 100).toFixed(2)) : 0;
      const wpm = Number(stats.charCount.toFixed(1));
      setClinicalResult({
        schemeId: scheme.id,
        weekKey: '',
        wpm,
        accuracy,
        charCount: stats.charCount,
        correctCount: stats.correct,
        wrongCount: stats.wrong,
        wrongChars: stats.wrongChars,
        telemetry: {
          mean_iki: 0,
          std_iki: 0,
          min_iki: 0,
          sample_count: 0,
          blur_count: telemetryRef.current.blurCount
        },
        finishedAt: Date.now()
      });
      setClinicalResultOpen(true);
      showToast('云端成绩服务加载失败，已展示本地 60s 测速结果');
      return;
    }

    const stats = clinicalStatsRef.current;
    const totalTried = stats.correct + stats.wrong;
    const accuracy =
      totalTried > 0 ? Number(((stats.correct / totalTried) * 100).toFixed(2)) : 0;
    const wpm = Number(stats.charCount.toFixed(1));
    const telemetry = clinicalMod.computeIkiTelemetry(
      telemetryRef.current.intervals,
      telemetryRef.current.blurCount
    );
    const now = Date.now();
    const weekKey = clinicalMod.getCurrentShanghaiWeekKey(new Date(now));

    const summary: ClinicalRunSummary = {
      schemeId: scheme.id,
      weekKey,
      wpm,
      accuracy,
      charCount: stats.charCount,
      correctCount: stats.correct,
      wrongCount: stats.wrong,
      wrongChars: stats.wrongChars,
      telemetry,
      finishedAt: now
    };

    if (stats.charCount > 0) {
      setArchive((prev) => {
        const logEntry: SessionLogEntry = {
          sessionId: createSessionId(),
          date: getTodayStr(new Date(now)),
          schemeId: scheme.id,
          chars: stats.charCount,
          correct: stats.correct,
          wrong: stats.wrong,
          wpm: Math.round(wpm),
          finishedAt: now
        };
        const nextSessionLogs = [logEntry, ...prev.sessionLogs].slice(0, 500);
        const nextDailyHistory = rebuildDailyHistoryFromSessions(
          nextSessionLogs,
          prev.dailyHistory
        );
        const updated: UserArchive = {
          ...prev,
          updatedAt: now,
          sessionLogs: nextSessionLogs,
          dailyHistory: nextDailyHistory
        };
        if (authState.user) {
          void syncMod.pushArchive(authState.user.id, updated).then((ok) => {
            if (ok) setLastSyncedAt(Date.now());
          });
        }
        return updated;
      });
    }

    setClinicalResult(summary);
    setClinicalResultOpen(true);

    const integrity = validateClinicalRunIntegrity({
      wpm,
      accuracy,
      charCount: stats.charCount,
      telemetry
    });

    if (!integrity.valid) {
      if (!authState.user) {
        setClinicalSubmitState({ status: 'idle' });
        setGuestVerifyState(
          stats.charCount <= 0 || accuracy < BOARD_MIN_ACCURACY
            ? { status: 'idle' }
            : { status: 'unverified', reason: 'unverified' }
        );
      } else {
        setClinicalSubmitState({ status: 'recorded', eligible: false });
      }
      return;
    }

    if (!authState.user) {
      setClinicalSubmitState({ status: 'idle' });
      if (stats.charCount <= 0 || accuracy < BOARD_MIN_ACCURACY) {
        setGuestVerifyState({ status: 'idle' });
        return;
      }

      const runSeq = clinicalRunSeqRef.current;
      setGuestVerifyState({ status: 'verifying' });

      let guestSession = guestSessionRef.current;
      if (!guestSession && guestStartPromiseRef.current) {
        const startRes = await guestStartPromiseRef.current;
        if (clinicalRunSeqRef.current !== runSeq) return;
        if (startRes.ok && startRes.sessionId && startRes.claimToken) {
          guestSession = {
            sessionId: startRes.sessionId,
            claimToken: startRes.claimToken,
            weekKey: startRes.weekKey
          };
          guestSessionRef.current = guestSession;
        }
      }

      if (!guestSession) {
        setGuestVerifyState({
          status: 'unverified',
          reason: 'offline_or_start_failed'
        });
        return;
      }

      if (clinicalServerStartedAtRef.current > 0) {
        const serverElapsed = Date.now() - clinicalServerStartedAtRef.current;
        if (serverElapsed < 58600) {
          await new Promise((resolve) =>
            window.setTimeout(resolve, 58600 - serverElapsed)
          );
          if (clinicalRunSeqRef.current !== runSeq) return;
        }
      }

      const finishRes = await clinicalMod.finishGuestClinicalSession({
        sessionId: guestSession.sessionId,
        claimToken: guestSession.claimToken,
        wpm,
        accuracy,
        charCount: stats.charCount,
        telemetry
      });

      if (clinicalRunSeqRef.current !== runSeq) return;
      guestSessionRef.current = null;
      guestStartPromiseRef.current = null;

      if (finishRes.ok && finishRes.isVerified && finishRes.claimExpiresAt) {
        const claim: PendingGuestClaim = {
          claimToken: guestSession.claimToken,
          schemeId: scheme.id,
          weekKey: guestSession.weekKey || weekKey,
          wpm,
          accuracy,
          charCount: stats.charCount,
          claimExpiresAt: finishRes.claimExpiresAt
        };
        clinicalMod.savePendingGuestClaim(claim);
        setGuestVerifyState({ status: 'verified', claim });
      } else {
        setGuestVerifyState({
          status: 'unverified',
          reason: finishRes.reason || finishRes.error || 'unverified'
        });
      }
      return;
    }

    if (stats.charCount <= 0) {
      setClinicalSubmitState({ status: 'recorded', eligible: false });
      return;
    }

    setClinicalSubmitState({ status: 'submitting' });
    let sessionId = clinicalSessionIdRef.current;
    if (!sessionId && clinicalStartPromiseRef.current) {
      const startRes = await clinicalStartPromiseRef.current;
      if (startRes.ok && startRes.sessionId) {
        sessionId = startRes.sessionId;
      } else {
        setClinicalSubmitState({
          status: 'error',
          error: startRes.error || '未能创建云端压测会话'
        });
        return;
      }
    }

    if (!sessionId) {
      setClinicalSubmitState({
        status: 'error',
        error: '云端压测会话未就绪'
      });
      return;
    }

    if (clinicalServerStartedAtRef.current > 0) {
      const serverElapsed = Date.now() - clinicalServerStartedAtRef.current;
      if (serverElapsed < 58600) {
        await new Promise((resolve) =>
          window.setTimeout(resolve, 58600 - serverElapsed)
        );
      }
    }

    const submitRes = await clinicalMod.submitClinicalSession({
      sessionId,
      wpm,
      accuracy,
      charCount: stats.charCount,
      telemetry
    });

    if (submitRes.ok) {
      setClinicalSubmitState({
        status: 'recorded',
        eligible: submitRes.eligible
      });
    } else {
      setClinicalSubmitState({
        status: 'error',
        error: submitRes.error || '云端校验提交失败'
      });
    }
  }, [authState.user, prefs.soundMode, scheme.id, triggerZen]);

  useEffect(() => {
    if (practiceMode !== 'clinical' || clinicalPhase !== 'running') return;
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - clinicalStartPerfRef.current;
      const remain = Math.max(0, Math.ceil((60000 - elapsed) / 1000));
      setClinicalRemainingSec((prev) => (prev !== remain ? remain : prev));
      if (elapsed >= 60000) {
        window.clearInterval(timer);
        void finishClinicalRun();
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [clinicalPhase, finishClinicalRun, practiceMode]);

  useEffect(() => {
    if (practiceMode !== 'clinical' || clinicalPhase !== 'running') return;
    const onWindowBlur = () => {
      telemetryRef.current.blurCount += 1;
    };
    window.addEventListener('blur', onWindowBlur);
    return () => window.removeEventListener('blur', onWindowBlur);
  }, [clinicalPhase, practiceMode]);

  useEffect(() => {
    if (!catalogOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        catalogAnchorRef.current &&
        !catalogAnchorRef.current.contains(e.target as Node)
      ) {
        setCatalogOpen(false);
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    return () => window.removeEventListener('mousedown', onMouseDown);
  }, [catalogOpen]);

  const recordClinicalIkiSample = useCallback(() => {
    if (practiceMode === 'clinical' && clinicalPhase !== 'finished') {
      const nowTs = performance.now();
      if (telemetryRef.current.lastKeyTs !== null) {
        telemetryRef.current.intervals.push(nowTs - telemetryRef.current.lastKeyTs);
      }
      telemetryRef.current.lastKeyTs = nowTs;
    }
  }, [clinicalPhase, practiceMode]);

  const handleMobileKey = useCallback(
    (key: string) => {
      recordClinicalIkiSample();
      handleLetterKey(key);
    },
    [handleLetterKey, recordClinicalIkiSample]
  );

  const handleMobileBackspace = useCallback(() => {
    if (inputBuffer.length > 0) {
      recordClinicalIkiSample();
      playKeySound(prefs.soundMode, 'final', 'Backspace');
      setInputBuffer((buf) => buf.slice(0, -1));
    }
  }, [inputBuffer.length, prefs.soundMode, recordClinicalIkiSample]);

  const handleMobileImeWarning = useCallback((msg: string) => {
    setImeWarning(msg);
    if (imeWarningTimerRef.current) {
      window.clearTimeout(imeWarningTimerRef.current);
    }
    imeWarningTimerRef.current = window.setTimeout(() => {
      setImeWarning((prev) => (prev === msg ? '' : prev));
    }, 3600);
  }, []);

  useEffect(() => {
    document.body.style.overflow = anyModalOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [anyModalOpen]);

  useEffect(() => {
    const vv = window.visualViewport;
    const syncViewport = () => {
      const vh = vv ? vv.height : window.innerHeight;
      const kbInset = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
      document.documentElement.style.setProperty('--app-vh', `${Math.round(vh)}px`);
      document.documentElement.style.setProperty('--kb-inset', `${Math.round(kbInset)}px`);
      setSoftKeyboardOpen(kbInset > 120);
      setIsMobileViewport(window.innerWidth <= 768);
      setViewportResizeNonce((n) => n + 1);
    };

    syncViewport();
    if (!vv) {
      window.addEventListener('resize', syncViewport);
      return () => window.removeEventListener('resize', syncViewport);
    }
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);
    return () => {
      vv.removeEventListener('resize', syncViewport);
      vv.removeEventListener('scroll', syncViewport);
    };
  }, []);

  useEffect(() => {
    setEdgeTtsDegradeListener(showToast);
    return () => setEdgeTtsDegradeListener(null);
  }, [showToast]);

  // Global paste guard while typing in the main stage (never interferes with modal inputs)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (anyModalOpen) return;
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName || '';
      const isTypingSink = activeEl?.dataset?.typingSink === 'true';
      if (!isTypingSink && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
        return;
      }
      e.preventDefault();
      handleMobileImeWarning('已拦截粘贴操作，请直接手动敲击键盘练习');
    };
    window.addEventListener('paste', onPaste, true);
    return () => window.removeEventListener('paste', onPaste, true);
  }, [anyModalOpen, handleMobileImeWarning]);

  // Idle pre-warm for active sound pack, secondary schemes, and specialized camps after load
  useEffect(() => {
    const prewarm = () => {
      const scheduleIdle =
        typeof window.requestIdleCallback === 'function'
          ? (cb: () => void) => window.requestIdleCallback(cb, { timeout: 3000 })
          : (cb: () => void) => window.setTimeout(cb, 2500);

      scheduleIdle(() => {
        if (soundModeRef.current !== 'mute') {
          void preloadSoundPack(soundModeRef.current);
        }
        preloadOtherSchemes(schemeIdRef.current);
        void import('./core/corpus/campCorpus').catch(() => {});
      });
    };

    if (document.readyState === 'complete') {
      prewarm();
      return;
    }
    window.addEventListener('load', prewarm, { once: true });
    return () => window.removeEventListener('load', prewarm);
  }, []);

  // Synchronously unlock Web Audio + Web Speech on first user gesture and preload active sound pack
  useEffect(() => {
    const handleFirstGesture = () => {
      unlockAudioContext();
      teacherAudio.unlock();
      if (soundModeRef.current !== 'mute') {
        void preloadSoundPack(soundModeRef.current);
      }
      window.removeEventListener('pointerdown', handleFirstGesture, true);
      window.removeEventListener('touchstart', handleFirstGesture, true);
      window.removeEventListener('keydown', handleFirstGesture, true);
    };
    window.addEventListener('pointerdown', handleFirstGesture, {
      capture: true,
      passive: true
    });
    window.addEventListener('touchstart', handleFirstGesture, {
      capture: true,
      passive: true
    });
    window.addEventListener('keydown', handleFirstGesture, {
      capture: true,
      passive: true
    });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture, true);
      window.removeEventListener('touchstart', handleFirstGesture, true);
      window.removeEventListener('keydown', handleFirstGesture, true);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (anyModalOpen) {
        if (e.key === 'Escape' && !showOnboarding) {
          setReportOpen(false);
          setClinicalResultOpen(false);
          setWeeklyBoardOpen(false);
          setCatalogOpen(false);
          setProfileOpen(false);
          setMemoryOpen(false);
          setClassroomOpen(false);
          setMistakeOpen(false);
          setAiSettingsOpen(false);
          setSyncOpen(false);
          setPosterOpen(false);
          setDonateOpen(false);
          setContactOpen(false);
          setCustomSchemeModalOpen(false);
        }
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName || '';
      const isTypingSink = activeEl?.dataset?.typingSink === 'true';
      if (!isTypingSink && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
        return;
      }

      if (e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'h') {
          e.preventDefault();
          cycleHintMode();
          return;
        }
        if (k === 'v') {
          e.preventDefault();
          replayVoice();
          return;
        }
        if (k === 's') {
          e.preventDefault();
          cycleSoundMode();
          return;
        }
        if (k === 'n') {
          e.preventDefault();
          if (practiceMode === 'clinical') {
            enterClinicalMode(true);
            showToast('已生成新一轮 60 秒压测语料');
          } else {
            loadCategory(currentCategory);
            showToast('已轮换下一篇不重复短文');
          }
          return;
        }
        if (k === 'r') {
          e.preventDefault();
          resetTypingState();
          return;
        }
      }

      if (isTypingSink) {
        return;
      }

      if (e.ctrlKey || e.metaKey) return;

      if (e.isComposing || e.key === 'Process' || e.keyCode === 229) {
        setImeWarning('⚠ 检测到中文输入法，请按 Shift 或 Caps 切换为英文状态后再打字！');
        return;
      }

      const keyPattern = scheme.usesSemicolon ? /^[a-zA-Z;]$/ : /^[a-zA-Z]$/;
      const isValidTypingKey =
        keyPattern.test(e.key) || (e.key === 'Backspace' && inputBuffer.length > 0);

      if (!e.repeat && isValidTypingKey) {
        recordClinicalIkiSample();
      }

      if (e.key === 'Backspace') {
        if (inputBuffer.length > 0) {
          e.preventDefault();
          playKeySound(prefs.soundMode, 'final', 'Backspace');
          setInputBuffer((buf) => buf.slice(0, -1));
        }
        return;
      }

      if (e.key === ' ' || e.key === 'Enter') {
        playKeySound(prefs.soundMode, 'final', e.key);
      }

      if (keyPattern.test(e.key)) {
        e.preventDefault();
        handleLetterKey(e.key.toLowerCase());
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (anyModalOpen || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const keyPattern = scheme.usesSemicolon ? /^[a-zA-Z;]$/ : /^[a-zA-Z]$/;
      if (
        keyPattern.test(e.key) ||
        e.key === 'Backspace' ||
        e.key === ' ' ||
        e.key === 'Enter'
      ) {
        playKeyUpSound(prefs.soundMode, e.key);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    anyModalOpen,
    currentCategory,
    cycleHintMode,
    cycleSoundMode,
    enterClinicalMode,
    handleLetterKey,
    inputBuffer.length,
    loadCategory,
    practiceMode,
    prefs.soundMode,
    recordClinicalIkiSample,
    replayVoice,
    resetTypingState,
    scheme.usesSemicolon,
    showOnboarding,
    showToast
  ]);

  const handleExportBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(archive, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shuangpin-pulse-backup-${getTodayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('长期记忆档案已导出');
  }, [archive, showToast]);

  const handleImportBackup = useCallback(
    (jsonStr: string) => {
      try {
        const imported = parseImportedArchiveJson(jsonStr);
        setArchive(imported);
        void saveArchive(imported);
        showToast('档案恢复成功（已兼容转换旧版数据）');
      } catch {
        showToast('备份文件格式无效');
      }
    },
    [showToast]
  );

  const handleManualSync = useCallback(async () => {
    if (!authState.user) return;
    setSyncing(true);
    try {
      const { pullAndMergeArchive } = await importWithRecovery(() =>
        import('./core/sync/syncService')
      );
      const localSnapshot: UserArchive = {
        ...archive,
        customSchemes: customSchemesRef.current
      };
      const res = await pullAndMergeArchive(authState.user.id, localSnapshot);
      if (res.synced) {
        setArchive(res.archive);
        const syncedCustom = res.archive.customSchemes || [];
        saveCustomSchemes(syncedCustom);
        setCustomSchemes(syncedCustom);
        setLastSyncedAt(Date.now());
        showToast('已与云端档案完成合并同步');
      } else {
        showToast('同步失败，请检查网络连接');
      }
    } catch {
      showToast('同步模块加载失败，请稍后重试');
    } finally {
      setSyncing(false);
    }
  }, [archive, authState.user, showToast]);

  const totalHan = useMemo(() => tokens.filter((t) => t.isHan).length, [tokens]);
  const doneHan = useMemo(
    () => tokens.slice(0, cursorIdx).filter((t) => t.isHan).length,
    [tokens, cursorIdx]
  );
  const progressPct =
    practiceMode === 'clinical'
      ? Math.min(100, Math.round(((60 - clinicalRemainingSec) / 60) * 100))
      : totalHan > 0
        ? Math.round((doneHan / totalHan) * 100)
        : 0;

  const slowChars = useMemo(
    () => [...sessionMetrics.chars].sort((a, b) => b.ms - a.ms).slice(0, 5),
    [sessionMetrics.chars]
  );

  const hasDiagAlert = useMemo(() => {
    const combined = getCombinedDiagStats(archive, scheme.id);
    return Object.values(combined).some((b) => (b?.count || 0) > 0);
  }, [archive, scheme.id]);

  const userLabel = useMemo(() => {
    if (!authState.user) return null;
    const callsign = leaderboardProfile?.callsign?.trim();
    return callsign || '匿名诊友';
  }, [authState.user, leaderboardProfile]);

  const openSyncModal = useCallback(
    (context: LoginContext = 'default', claimCtx: LoginClaimContext | null = null) => {
      ensureCloudAuthReady();
      setSyncLoginContext(context);
      setSyncClaimContext(claimCtx);
      setSyncOpen(true);
    },
    [ensureCloudAuthReady]
  );

  const currentModeLabel = useMemo(() => {
    if (practiceMode === 'clinical') return '60s 压测';
    if (coachBanner) return '靶向特训';
    if (customArticle) return getArticleTopicLabel(currentArticle);
    return CAMP_META.find((c) => c.id === currentCategory)?.label || '综合摸底';
  }, [coachBanner, currentArticle, currentCategory, customArticle, practiceMode]);

  const roundSnapshot = useMemo(
    () =>
      buildRoundReportSnapshot({
        scheme,
        modeLabel: currentModeLabel,
        articleTitle: currentArticle.title,
        wpm: sessionMetrics.wpm,
        acc: sessionMetrics.acc,
        wrongCount: sessionMetrics.wrong,
        wrongChars: sessionMetrics.wrongChars,
        charTimings: sessionMetrics.chars,
        slowChars,
        elapsedMs: sessionMetrics.elapsedMs,
        tokens,
        errorSamples: sessionErrorSamples,
        telemetry: mentorTelemetry,
        mentorDiagnosis,
        now: sessionMetrics.finishedAt || Date.now()
      }),
    [
      currentArticle.title,
      currentModeLabel,
      mentorDiagnosis,
      mentorTelemetry,
      scheme,
      sessionErrorSamples,
      sessionMetrics,
      slowChars,
      tokens
    ]
  );

  const archiveSnapshot = useMemo(
    () => buildArchiveReportSnapshot(archive, scheme),
    [archive, scheme]
  );

  const activePosterSnapshot = useMemo(() => {
    if (!posterOpen) return null;
    if (posterSource === 'round' && isSessionFinished) {
      return roundSnapshot.checkup;
    }
    return archiveSnapshot.checkup;
  }, [archiveSnapshot, isSessionFinished, posterOpen, posterSource, roundSnapshot]);

  return (
    <div
      className={`magazine-shell ${zenActive ? 'zen-active' : ''} ${
        softKeyboardOpen ? 'soft-kb-open' : ''
      }`}
    >
      <Masthead
        schemeId={prefs.schemeId}
        activeSchemeName={scheme.name}
        customSchemes={customSchemes}
        onChangeScheme={handleSelectScheme}
        onOpenCustomSchemeModal={() => setCustomSchemeModalOpen(true)}
        onExportCustomScheme={handleExportCustomScheme}
        onDeleteCustomScheme={handleDeleteCustomScheme}
        currentCategory={currentCategory}
        isClinicalMode={practiceMode === 'clinical'}
        isTargetedMode={practiceMode === 'practice' && Boolean(coachBanner)}
        onSelectCategory={loadCategory}
        onEnterClinicalMode={() => enterClinicalMode(true)}
        theme={prefs.theme}
        onToggleTheme={() =>
          setPrefs((p) => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' }))
        }
        aiLoading={aiLoading}
        hasDiagAlert={hasDiagAlert}
        isCloudSignedIn={Boolean(authState.user)}
        userLabel={userLabel}
        onRunTargetedTraining={() => void handleRunTargetedTraining()}
        onOpenClassroom={() => setClassroomOpen(true)}
        onOpenMemory={() => setMemoryOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenMistake={() => setMistakeOpen(true)}
        onOpenWeeklyBoard={() => {
          ensureCloudAuthReady();
          setWeeklyBoardOpen(true);
        }}
        onOpenSync={() => openSyncModal('default')}
        onOpenDonate={() => setDonateOpen(true)}
        onOpenContact={() => setContactOpen(true)}
      />

      {practiceMode === 'clinical' ? (
        <Suspense fallback={null}>
          <ClinicalCountdownBanner
            phase={clinicalPhase}
            startPerfMs={clinicalStartPerfMs}
            wpm={sessionMetrics.wpm}
            acc={sessionMetrics.acc}
            doneHan={doneHan}
            title={currentArticle.title}
            focus={currentArticle.focus}
            onExitClinical={exitClinicalMode}
          />
        </Suspense>
      ) : (
        <>
          <div className="sub-header">
            <div className="article-meta">
              {!customArticle && currentCategory === 'mixed' ? (
                <div ref={catalogAnchorRef} className="article-catalog-anchor">
                  <button
                    type="button"
                    className="article-catalog-trigger"
                    aria-haspopup="dialog"
                    aria-expanded={catalogOpen}
                    onClick={() => setCatalogOpen((prev) => !prev)}
                    title="点击打开综合摸底文章目录"
                  >
                    <span className="article-topic-tag">
                      {getArticleTopicLabel(currentArticle)}
                    </span>
                    <span className="article-title-sep" aria-hidden="true">
                      ·
                    </span>
                    <span className="article-title">{currentArticle.title}</span>
                    <span className="nav-caret" aria-hidden="true">
                      ▾
                    </span>
                  </button>
                  {catalogOpen && (
                    <Suspense fallback={null}>
                      <ArticleCatalogPopover
                        open={catalogOpen}
                        articles={MIXED_ARTICLES}
                        currentArticleId={currentArticle.id}
                        visitedIds={recentMixedIds}
                        onSelectArticle={handleSelectMixedArticle}
                        onClose={() => setCatalogOpen(false)}
                      />
                    </Suspense>
                  )}
                </div>
              ) : (
                <>
                  <span className="article-topic-tag">
                    {getArticleTopicLabel(currentArticle)}
                  </span>
                  <span className="article-title-sep" aria-hidden="true">
                    ·
                  </span>
                  <span className="article-title">{currentArticle.title}</span>
                </>
              )}
              {Boolean(customArticle) && !coachBanner && (
                <span className="article-focus">{currentArticle.focus}</span>
              )}
            </div>
            <div className="metrics-strip tabular-nums">
              <span className="metric-item">
                进度<strong>{doneHan} / {totalHan}</strong>
              </span>
              <span className="metric-item">
                速度<strong>{sessionMetrics.wpm}</strong> 字/分
              </span>
              <span className="metric-item">
                准确<strong>{sessionMetrics.acc}%</strong>
              </span>
            </div>
          </div>

          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </>
      )}

      {coachBanner && (
        <div className={`ai-coach-note ${coachNoteExpanded ? 'expanded' : 'collapsed'}`}>
          <div className="ai-coach-head">
            <div className="ai-coach-title-group">
              <span className="ai-coach-label">AI 靶向处方</span>
              {coachBanner.focus && (
                <span className="ai-coach-focus" title={coachBanner.focus}>
                  {coachBanner.focus}
                </span>
              )}
            </div>
            <div className="ai-coach-controls">
              <span className="engine-stamp">{coachBanner.engineLabel}</span>
              <button
                type="button"
                className="engine-switch-link"
                onClick={() => {
                  setAiUnavailableNotice(null);
                  setAiSettingsTab('byok');
                  setAiSettingsOpen(true);
                }}
              >
                切换引擎 / 配置 Key
              </button>
              <button
                type="button"
                className="coach-toggle-btn"
                aria-expanded={coachNoteExpanded}
                onClick={() => setCoachNoteExpanded((v) => !v)}
              >
                {coachNoteExpanded ? '收起 ▴' : '展开处方 ▾'}
              </button>
            </div>
          </div>
          {coachNoteExpanded && (
            <div className="ai-coach-body">
              <p className="ai-coach-comment">{coachBanner.comment}</p>
              {coachBanner.tips.length > 0 && (
                <div className="ai-tips-row">
                  {coachBanner.tips.map((tip, idx) => (
                    <span key={idx} className="ai-tip-tag">
                      💡 {tip}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <TypingStage
        tokens={tokens}
        cursorIdx={cursorIdx}
        inputBuffer={inputBuffer}
        isSessionFinished={isSessionFinished}
        hintMode={prefs.hintMode}
        wrongIndices={wrongIndices}
        altReadingMap={altReadingMap}
        shakeIdx={shakeIdx}
        shakeNonce={shakeNonce}
        diagFeedback={diagFeedback}
        imeWarning={imeWarning}
        schemeName={scheme.name}
        isClinicalMode={practiceMode === 'clinical'}
        usesSemicolon={scheme.usesSemicolon}
        anyModalOpen={anyModalOpen}
        onMobileKey={handleMobileKey}
        onMobileBackspace={handleMobileBackspace}
        onMobileImeWarning={handleMobileImeWarning}
        onStageTapUnlockAudio={() => {
          unlockAudioContext();
          teacherAudio.unlock();
        }}
        viewportResizeNonce={viewportResizeNonce}
      />

      <div
        className={`keyboard-collapse-wrap ${
          mobileKeyboardVisible ? 'mobile-expanded' : ''
        } ${!desktopKeyboardVisible ? 'desktop-hidden' : ''}`}
      >
        <LeadKeyboard
          scheme={scheme}
          pressedKeys={pressedKeys}
          guideKeys={guideKeys}
          keyStats={archive.keyStatsByScheme[scheme.id] || {}}
          onKeyClick={handleLetterKey}
        />
      </div>

      <SegmentedDock
        hintMode={prefs.hintMode}
        soundMode={prefs.soundMode}
        keyboardVisible={
          isMobileViewport ? mobileKeyboardVisible : desktopKeyboardVisible
        }
        onCycleHint={cycleHintMode}
        onReplayVoice={replayVoice}
        onCycleSound={cycleSoundMode}
        onNextArticle={() => {
          if (practiceMode === 'clinical') {
            enterClinicalMode(true);
            showToast('已生成新一轮 60 秒压测语料');
          } else {
            loadCategory(currentCategory);
            showToast('已轮换下一篇不重复短文');
          }
        }}
        onRestart={() => resetTypingState()}
        onToggleKeyboard={() => {
          if (isMobileViewport) {
            setMobileKeyboardVisible((v) => !v);
          } else {
            setDesktopKeyboardVisible((v) => !v);
          }
        }}
      />

      <footer className="editorial-colophon">
        <div className="colophon-bar">
          <a href="/guide/" className="colophon-nav-link">
            双拼键位表
          </a>
          <span aria-hidden="true">·</span>
          <a href="/tips/" className="colophon-nav-link">
            提速指南
          </a>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            className="colophon-donate-link"
            onClick={() => setDonateOpen(true)}
          >
            赞赏
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            className="colophon-donate-link"
            onClick={() => setContactOpen(true)}
          >
            联系反馈
          </button>
          <span aria-hidden="true">·</span>
          <a
            href={CONTACT_INFO.githubIssuesUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="colophon-nav-link"
          >
            GitHub Issues
          </a>
        </div>
        <div className="colophon-contact-line">
          <button
            type="button"
            className="colophon-donate-link"
            onClick={() => setContactOpen(true)}
          >
            QQ {CONTACT_INFO.qq}
          </button>
          <span aria-hidden="true">·</span>
          <a href={`mailto:${CONTACT_INFO.email}`} className="colophon-nav-link">
            {CONTACT_INFO.email}
          </a>
        </div>
        <details className="colophon-guide">
          <summary
            className="colophon-guide-summary"
            onClick={(e) => {
              if (e.detail > 0) e.currentTarget.blur();
            }}
          >
            自然码双拼指南与常见问题
          </summary>
          <div className="colophon-guide-body">
            <div className="colophon-guide-grid">
              <section className="colophon-guide-card">
                <h2>自然码双拼入门与多方案切换</h2>
                <p>
                  双拼将声母与韵母各映射为 1 个键位，固定两键一字。自然码双拼记忆直观：zh→V、ch→I、sh→U，零声母遵循双写或首尾键规则（如「啊」aa、「安」an）。本站同时支持自然码、小鹤、微软、搜狗及智能 ABC，打开即练。
                </p>
              </section>
              <section className="colophon-guide-card">
                <h2>常见错因与 9 维盲区纠错</h2>
                <p>
                  打字卡顿多由发音混淆或指法惯性引起。本地引擎实时完成 9 维盲区诊断，精准识别前后鼻音、平翘舌、n/l 混淆与相邻键手滑、韵母盲区、全拼干扰；错字即刻触发标准普通话纠音与带声调双拼码对照。
                </p>
              </section>
              <section className="colophon-guide-card">
                <h2>在线双拼测速与靶向玩法</h2>
                <p>
                  点击「60s 压测」即可开始在线双拼测速，首键自动计时并统计实时字速与准确率，高准确率成绩可计入周度稳健榜；结合错词本与 AI 靶向特训，高效练成盲打肌肉记忆。
                </p>
              </section>
            </div>
          </div>
        </details>
      </footer>

      {donateOpen && (
        <Suspense fallback={null}>
          <DonateModal open={donateOpen} onClose={() => setDonateOpen(false)} />
        </Suspense>
      )}

      {contactOpen && (
        <Suspense fallback={null}>
          <ContactModal
            open={contactOpen}
            onClose={() => setContactOpen(false)}
            onToast={showToast}
          />
        </Suspense>
      )}

      {showOnboarding && (
        <Suspense fallback={null}>
          <OnboardingModal
            open={showOnboarding}
            currentSchemeId={prefs.schemeId}
            onSelectScheme={handleSelectScheme}
          />
        </Suspense>
      )}

      {reportOpen && (
        <Suspense fallback={null}>
          <SessionReportModal
            open={reportOpen}
            snapshot={roundSnapshot}
            telemetry={mentorTelemetry}
            mentorDiagnosis={mentorDiagnosis}
            mentorLoading={mentorLoading}
            onClose={() => setReportOpen(false)}
            onNextArticle={() => loadCategory(currentCategory)}
            onRestart={() => resetTypingState()}
            onRunTargetedTraining={() => void handleRunTargetedTraining()}
            onStartTargetedDrill={(text, title = 'V3 靶向强化短文', focus = '9 维弱点定向训练') => {
              const item: ArticleItem = {
                id: `mentor-drill-${Date.now()}`,
                topic: 'tech',
                topicLabel: 'V3 靶向',
                title,
                focus,
                text
              };
              setPracticeMode('practice');
              setCustomArticle(item);
              setCoachBanner(null);
              resetTypingState(tokenizeText(text, scheme));
              showToast('已载入 V3 靶向强化短文');
            }}
            onApplyExternalDiagnosis={(ext) => {
              setMentorDiagnosis((prev) => ({
                source: 'l3_local',
                sourceBadge: 'L4 · 外部 AI 问诊导入',
                rootCauseAnalysis:
                  ext.rootCauseAnalysis ||
                  prev?.rootCauseAnalysis ||
                  '已载入外部 AI 深度诊断短文。',
                fixTips:
                  ext.fixTips && ext.fixTips.length > 0
                    ? ext.fixTips
                    : prev?.fixTips || [],
                targetedDrillText: ext.targetedDrillText
              }));
            }}
            onOpenAiSettings={() => {
              setReportOpen(false);
              setAiUnavailableNotice(null);
              setAiSettingsTab('byok');
              setAiSettingsOpen(true);
            }}
            onExportImage={() => {
              setReportOpen(false);
              setPosterSource('round');
              setPosterOpen(true);
            }}
            onToast={showToast}
          />
        </Suspense>
      )}

      {profileOpen && (
        <Suspense fallback={null}>
          <ProfileModal
            open={profileOpen}
            archive={archive}
            scheme={scheme}
            snapshot={archiveSnapshot}
            isSignedIn={Boolean(authState.user)}
            onClose={() => setProfileOpen(false)}
            onJumpCamp={(cat) => {
              setProfileOpen(false);
              loadCategory(cat);
            }}
            onResetProfile={() => {
              setArchive((prev) => ({
                ...prev,
                updatedAt: Date.now(),
                phoneticDiagStats: createDefaultArchive().phoneticDiagStats,
                motorDiagStatsByScheme: {
                  ...prev.motorDiagStatsByScheme,
                  [scheme.id]: createEmptyMotorStats()
                },
                keyStatsByScheme: {
                  ...prev.keyStatsByScheme,
                  [scheme.id]: {}
                }
              }));
              showToast(`已清空 ${scheme.name} 诊断统计`);
            }}
            onGoAi={() => void handleRunTargetedTraining()}
            onExportImage={() => {
              setProfileOpen(false);
              setPosterSource('archive');
              setPosterOpen(true);
            }}
            onOpenSync={() => {
              setProfileOpen(false);
              openSyncModal('backup');
            }}
          />
        </Suspense>
      )}

      {memoryOpen && (
        <Suspense fallback={null}>
          <MemoryModal
            open={memoryOpen}
            archive={archive}
            isSignedIn={Boolean(authState.user)}
            onClose={() => setMemoryOpen(false)}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onOpenSync={() => {
              setMemoryOpen(false);
              openSyncModal('backup');
            }}
          />
        </Suspense>
      )}

      {classroomOpen && (
        <Suspense fallback={null}>
          <ClassroomModal
            open={classroomOpen}
            scheme={scheme}
            onClose={() => setClassroomOpen(false)}
          />
        </Suspense>
      )}

      {mistakeOpen && (
        <Suspense fallback={null}>
          <MistakeModal
            open={mistakeOpen}
            customMistakes={archive.customMistakes}
            onClose={() => setMistakeOpen(false)}
            onAddMistakes={(words) => {
              setArchive((prev) => {
                const next = [...prev.customMistakes];
                for (const w of words) {
                  if (!next.includes(w)) next.unshift(w);
                }
                return { ...prev, updatedAt: Date.now(), customMistakes: next };
              });
            }}
            onRemoveMistake={(idx) => {
              setArchive((prev) => {
                const next = [...prev.customMistakes];
                next.splice(idx, 1);
                return { ...prev, updatedAt: Date.now(), customMistakes: next };
              });
            }}
          />
        </Suspense>
      )}

      {aiSettingsOpen && (
        <Suspense fallback={null}>
          <AiSettingsModal
            open={aiSettingsOpen}
            initialTab={aiSettingsTab}
            unavailableNotice={aiUnavailableNotice}
            byokConfig={byokConfig}
            archive={archive}
            scheme={scheme}
            onClose={() => {
              setAiSettingsOpen(false);
              setAiUnavailableNotice(null);
            }}
            onSaveByok={(cfg) => {
              setByokConfig(cfg);
              saveByokConfig(cfg);
            }}
            onLoadCustomText={(text) => {
              const item: ArticleItem = {
                id: `custom-${Date.now()}`,
                topic: 'tech',
                topicLabel: '自定义导入',
                title: '自定义导入特训',
                focus: `本地确定性${scheme.name}解析`,
                text
              };
              setCustomArticle(item);
              setCoachBanner(null);
              resetTypingState(tokenizeText(text, scheme));
              showToast('自定义短文已载入打字区');
            }}
            onRunTargetedAfterSave={() => void handleRunTargetedTraining()}
            onToast={showToast}
          />
        </Suspense>
      )}

      {syncOpen && (
        <Suspense fallback={null}>
          <SyncModal
            open={syncOpen}
            authState={authState}
            schemeId={prefs.schemeId}
            leaderboardProfile={leaderboardProfile}
            leaderboardProfileLoaded={leaderboardProfileLoaded}
            onProfileSaved={(nextProfile) => {
              setLeaderboardProfile(nextProfile);
              setSyncClaimBanner(null);
              setBoardRefreshNonce((n) => n + 1);
            }}
            syncing={syncing}
            lastSyncedAt={lastSyncedAt}
            onClose={() => {
              setSyncOpen(false);
              setSyncClaimBanner(null);
            }}
            onManualSync={() => void handleManualSync()}
            onOpenBoard={() => {
              setSyncOpen(false);
              setSyncClaimBanner(null);
              ensureCloudAuthReady();
              setWeeklyBoardOpen(true);
            }}
            onToast={showToast}
            claimBanner={syncClaimBanner}
            loginContext={syncLoginContext}
            claimContext={syncClaimContext}
          />
        </Suspense>
      )}

      {posterOpen && activePosterSnapshot && (
        <Suspense fallback={null}>
          <ReportCardModal
            open={posterOpen}
            snapshot={activePosterSnapshot}
            canSwitchScope={isSessionFinished}
            onChangeScope={setPosterSource}
            onClose={() => setPosterOpen(false)}
            onToast={showToast}
          />
        </Suspense>
      )}

      {clinicalResultOpen && (
        <Suspense fallback={null}>
          <ClinicalResultModal
            open={clinicalResultOpen}
            result={clinicalResult}
            schemeName={scheme.name}
            isSignedIn={Boolean(authState.user)}
            userId={authState.user?.id || null}
            submitState={clinicalSubmitState}
            guestVerifyState={guestVerifyState}
            profile={leaderboardProfile}
            profileLoaded={leaderboardProfileLoaded}
            onProfileSaved={(nextProfile) => {
              setLeaderboardProfile(nextProfile);
              setBoardRefreshNonce((n) => n + 1);
            }}
            onOpenSync={() => {
              setClinicalResultOpen(false);
              openSyncModal('default');
            }}
            onClaimAndOpenSync={(claim, predictedRank) => {
              void import('./core/leaderboard/clinicalService')
                .then(({ savePendingGuestClaim }) => {
                  savePendingGuestClaim(claim);
                })
                .catch(() => {});
              setClinicalResultOpen(false);
              openSyncModal('claim', {
                wpm: claim.wpm,
                accuracy: claim.accuracy,
                predictedRank,
                claimExpiresAt: claim.claimExpiresAt
              });
            }}
            onOpenBoard={() => {
              setClinicalResultOpen(false);
              ensureCloudAuthReady();
              setWeeklyBoardOpen(true);
            }}
            onRetry={() => enterClinicalMode(true)}
            onExitClinical={exitClinicalMode}
            onClose={() => setClinicalResultOpen(false)}
            onToast={showToast}
          />
        </Suspense>
      )}

      {customSchemeModalOpen && (
        <Suspense fallback={null}>
          <CustomSchemeModal
            open={customSchemeModalOpen}
            activeSchemeId={prefs.schemeId}
            customSchemes={customSchemes}
            isCloudSignedIn={Boolean(authState.user)}
            syncing={syncing}
            onOpenSync={() => {
              setCustomSchemeModalOpen(false);
              openSyncModal('default');
            }}
            onSaveAndEnable={handleSaveCustomScheme}
            onSelectScheme={handleSelectScheme}
            onDeleteScheme={handleDeleteCustomScheme}
            onClose={() => setCustomSchemeModalOpen(false)}
            onToast={showToast}
          />
        </Suspense>
      )}

      {weeklyBoardOpen && (
        <Suspense fallback={null}>
          <WeeklyBoardDrawer
            open={weeklyBoardOpen}
            currentSchemeId={prefs.schemeId}
            isSignedIn={Boolean(authState.user)}
            userId={authState.user?.id || null}
            supabaseConfigured={authState.configured}
            profile={leaderboardProfile}
            profileLoaded={leaderboardProfileLoaded}
            onProfileChange={(nextProfile) => setLeaderboardProfile(nextProfile)}
            onStartClinical={() => enterClinicalMode(true)}
            onOpenSync={() => {
              setWeeklyBoardOpen(false);
              openSyncModal('default');
            }}
            onClose={() => setWeeklyBoardOpen(false)}
            onToast={showToast}
            refreshNonce={boardRefreshNonce}
          />
        </Suspense>
      )}

      <div className="toast-host">
        {toasts.map((t) => (
          <div key={t.id} className="toast-item">
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}
