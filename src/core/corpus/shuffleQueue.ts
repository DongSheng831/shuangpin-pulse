import {
  PRESET_CORPUS,
  TOPIC_ORDER,
  type ArticleItem,
  type CampCategory,
  type TopicGenre
} from './presets';
import {
  loadRecentArticleHistory,
  markArticleVisited,
  pickNextArticleFromPool,
  saveRecentArticleHistory,
  shuffleWithRng,
  type RecentArticleHistory
} from './queueCore';

export {
  loadRecentArticleHistory,
  markArticleVisited,
  pickNextArticleFromPool,
  saveRecentArticleHistory,
  shuffleWithRng,
  type RecentArticleHistory
};

const RECENT_CLINICAL_LEADS_KEY = 'shuangpin_pulse_recent_clinical_leads_v1';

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
  return pickNextArticleFromPool(pool, options);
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
