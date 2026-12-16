import {
  PRESET_CORPUS,
  TOPIC_ORDER,
  type ArticleItem,
  type CampCategory,
  type TopicGenre
} from './presets';

const RECENT_ARTICLES_KEY = 'shuangpin_pulse_recent_articles_v1';
const RECENT_CLINICAL_LEADS_KEY = 'shuangpin_pulse_recent_clinical_leads_v1';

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

/**
 * Picks the next non-repeating article from the given camp pool,
 * strongly preferring a different topic from `currentTopic` when available.
 * Once the entire pool has been visited, resets the pool history while still
 * avoiding an immediate repeat of `currentId`.
 */
export function pickNextArticle(
  category: CampCategory,
  options: {
    currentId?: string;
    currentTopic?: TopicGenre;
    recentIds?: string[];
    rng?: () => number;
  } = {}
): { article: ArticleItem; nextRecentIds: string[] } {
  const pool = PRESET_CORPUS[category] || PRESET_CORPUS.mixed;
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

export function loadRecentClinicalLeads(): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_CLINICAL_LEADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveRecentClinicalLeads(ids: string[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      RECENT_CLINICAL_LEADS_KEY,
      JSON.stringify(ids.slice(-10))
    );
  } catch {
    // Ignore storage write errors
  }
}

/**
 * Picks `count` articles balanced across all 6 topics for the 60s clinical stress test,
 * ensuring the opening paragraph avoids `recentLeadIds`.
 */
export function pickMultiTopicClinicalArticles(
  count = 8,
  recentLeadIds: string[] = [],
  rng: () => number = Math.random
): { articles: ArticleItem[]; nextRecentLeadIds: string[] } {
  const allArticles = Object.values(PRESET_CORPUS).flat();
  const byTopic = new Map<TopicGenre, ArticleItem[]>();
  for (const topic of TOPIC_ORDER) {
    byTopic.set(topic, []);
  }
  for (const item of allArticles) {
    const bucket = byTopic.get(item.topic);
    if (bucket) bucket.push(item);
  }

  const shuffledTopics = shuffleWithRng(TOPIC_ORDER, rng);
  const shuffledBuckets = new Map<TopicGenre, ArticleItem[]>();
  for (const topic of shuffledTopics) {
    shuffledBuckets.set(topic, shuffleWithRng(byTopic.get(topic) || [], rng));
  }

  // Ensure first article avoids recentLeadIds if possible
  const recentSet = new Set(recentLeadIds);
  const selected: ArticleItem[] = [];
  const usedIds = new Set<string>();

  const freshCandidates = shuffleWithRng(
    allArticles.filter((a) => !recentSet.has(a.id)),
    rng
  );
  if (freshCandidates.length > 0) {
    const lead = freshCandidates[0];
    selected.push(lead);
    usedIds.add(lead.id);
  }

  // Round-robin across all 6 topics for rich variety
  let topicCursor = 0;
  let guard = 0;
  while (selected.length < count && guard < allArticles.length * 2) {
    const topic = shuffledTopics[topicCursor % shuffledTopics.length];
    topicCursor++;
    guard++;
    const bucket = shuffledBuckets.get(topic) || [];
    const nextItem = bucket.find((item) => !usedIds.has(item.id));
    if (nextItem) {
      selected.push(nextItem);
      usedIds.add(nextItem.id);
    }
  }

  const leadId = selected[0]?.id;
  const nextRecentLeadIds = leadId
    ? [...recentLeadIds.filter((id) => id !== leadId), leadId].slice(-10)
    : recentLeadIds;

  return { articles: selected, nextRecentLeadIds };
}
