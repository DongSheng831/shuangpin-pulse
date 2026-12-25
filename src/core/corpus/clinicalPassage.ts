import { BOARD_MIN_ACCURACY } from '../leaderboard/constants';
import { MIXED_ARTICLES } from './mixedCorpus';
import type { ArticleItem } from './presets';
import {
  loadRecentClinicalLeads,
  pickMultiTopicClinicalArticles,
  saveRecentClinicalLeads
} from './shuffleQueue';

let inMemoryRecentClinicalLeads: string[] = [];

/**
 * Synchronously builds a 10-article multi-topic passage for the 60s clinical stress test.
 * Never throws or depends on async chunk fetching.
 */
export function buildClinicalPassage(): ArticleItem {
  try {
    const storedLeads = loadRecentClinicalLeads();
    const recentLeads =
      storedLeads.length > 0 ? storedLeads : inMemoryRecentClinicalLeads;
    const { articles, nextRecentLeadIds } = pickMultiTopicClinicalArticles(
      10,
      recentLeads
    );
    if (articles.length > 0) {
      inMemoryRecentClinicalLeads = nextRecentLeadIds;
      saveRecentClinicalLeads(nextRecentLeadIds);
      return {
        id: `clinical-${articles[0]?.id || Date.now()}`,
        topic: articles[0]?.topic || 'tech',
        topicLabel: '60s 压测',
        title: '全域稳健基准',
        focus: `首键触发 60 秒倒计时 · 准确率 ≥ ${BOARD_MIN_ACCURACY.toFixed(2)}% 计入本周稳健榜`,
        text: articles.map((item) => item.text).join('')
      };
    }
  } catch {
    // Fall back to static mixed corpus concatenation
  }

  return {
    id: `clinical-fallback-${Date.now()}`,
    topic: MIXED_ARTICLES[0]?.topic || 'tech',
    topicLabel: '60s 压测',
    title: '全域稳健基准',
    focus: `首键触发 60 秒倒计时 · 准确率 ≥ ${BOARD_MIN_ACCURACY.toFixed(2)}% 计入本周稳健榜`,
    text: MIXED_ARTICLES.slice(0, 10).map((item) => item.text).join('')
  };
}
