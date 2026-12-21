import type { ArticleItem, CampCategory, TopicGenre } from './meta';

const RECENT_ARTICLES_KEY = 'shuangpin_pulse_recent_articles_v1';

export type RecentArticleHistory = Record<CampCategory, string[]>;

function createEmptyHistory(): RecentArticleHistory {
  return {
    mixed: [],
    nasal: [],
    retroflex: [],
    nlfh: [],
    scheme_keys: []
  };
}

export function shuffleWithRng<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function loadRecentArticleHistory(): RecentArticleHistory {
  if (typeof localStorage === 'undefined') return createEmptyHistory();
  try {
    const raw = localStorage.getItem(RECENT_ARTICLES_KEY);
    if (!raw) return createEmptyHistory();
    const parsed = JSON.parse(raw) as Partial<RecentArticleHistory>;
    return {
      mixed: Array.isArray(parsed.mixed) ? parsed.mixed : [],
      nasal: Array.isArray(parsed.nasal) ? parsed.nasal : [],
      retroflex: Array.isArray(parsed.retroflex) ? parsed.retroflex : [],
      nlfh: Array.isArray(parsed.nlfh) ? parsed.nlfh : [],
      scheme_keys: Array.isArray(parsed.scheme_keys) ? parsed.scheme_keys : []
    };
  } catch {
    return createEmptyHistory();
  }
}

export function saveRecentArticleHistory(history: RecentArticleHistory): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(RECENT_ARTICLES_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage write errors
  }
}

export function pickNextArticleFromPool(
  pool: ArticleItem[],
  options: {
    currentId?: string;
    currentTopic?: TopicGenre;
    recentIds?: string[];
    rng?: () => number;
  } = {}
): { article: ArticleItem; nextRecentIds: string[] } {
  const rng = options.rng ?? Math.random;
  const recentSet = new Set(options.recentIds || []);

  let candidates = pool.filter(
    (item) => !recentSet.has(item.id) && item.id !== options.currentId
  );
  let resetOccurred = false;

  if (candidates.length === 0) {
    resetOccurred = true;
    candidates = pool.filter((item) => item.id !== options.currentId);
    if (candidates.length === 0) {
      candidates = [...pool];
    }
  }

  const crossTopic = options.currentTopic
    ? candidates.filter((item) => item.topic !== options.currentTopic)
    : [];
  const preferredPool = crossTopic.length > 0 ? crossTopic : candidates;

  const picked = shuffleWithRng(preferredPool, rng)[0];
  const nextRecentIds = resetOccurred
    ? [picked.id]
    : [...(options.recentIds || []), picked.id];

  return { article: picked, nextRecentIds };
}

export function markArticleVisited(recentIds: string[], articleId: string): string[] {
  if (recentIds.includes(articleId)) return recentIds;
  return [...recentIds, articleId];
}
