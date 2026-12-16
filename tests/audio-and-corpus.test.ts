import { describe, expect, it } from 'vitest';
import {
  isValidSoundMode,
  normalizeSoundMode,
  playCompletionChime,
  playKeySound,
  SOUND_MODE_LABEL,
  SOUND_MODE_ORDER
} from '../src/core/audio/keySound';
import {
  CAMP_META,
  getArticleTopicLabel,
  PRESET_CORPUS,
  TOPIC_ORDER
} from '../src/core/corpus/presets';
import {
  markArticleVisited,
  pickMultiTopicClinicalArticles,
  pickNextArticle
} from '../src/core/corpus/shuffleQueue';
import { buildClinicalPassage } from '../src/core/leaderboard/clinicalService';
import { parseTextToTokens } from '../src/core/pinyin/encoder';
import { getScheme } from '../src/core/schemes/registry';

describe('Keyboard Sound Engine & Corpus Diversity', () => {
  it('supports 5 sound modes (with clicky blue replacing silent) and migrates legacy silent', () => {
    expect(SOUND_MODE_ORDER).toEqual([
      'mahjong',
      'tactile',
      'clicky',
      'typewriter',
      'mute'
    ]);
    expect(SOUND_MODE_LABEL.clicky).toBe('青轴');
    expect(normalizeSoundMode('silent')).toBe('clicky');
    expect(normalizeSoundMode('clicky')).toBe('clicky');
    expect(normalizeSoundMode('unknown')).toBe('mahjong');

    for (const mode of SOUND_MODE_ORDER) {
      expect(isValidSoundMode(mode)).toBe(true);
      expect(SOUND_MODE_LABEL[mode]).toBeTruthy();
      expect(() => playKeySound(mode, 'initial')).not.toThrow();
      expect(() => playKeySound(mode, 'final')).not.toThrow();
      expect(() => playKeySound(mode, 'error')).not.toThrow();
      expect(() => playCompletionChime(mode)).not.toThrow();
    }
    expect(isValidSoundMode('silent')).toBe(false);
    expect(isValidSoundMode(null)).toBe(false);
  });

  it('provides at least 36 unique articles across 6 topics and 5+ topics per specialized camp', () => {
    const allArticles = Object.values(PRESET_CORPUS).flat();
    expect(allArticles.length).toBeGreaterThanOrEqual(36);

    const uniqueIds = new Set(allArticles.map((a) => a.id));
    expect(uniqueIds.size).toBe(allArticles.length);

    const globalTopics = new Set(allArticles.map((a) => a.topic));
    expect(globalTopics.size).toBe(TOPIC_ORDER.length);

    const zrm = getScheme('zrm');
    for (const camp of CAMP_META) {
      const list = PRESET_CORPUS[camp.id];
      expect(list.length).toBeGreaterThanOrEqual(6);
      const campTopics = new Set(list.map((a) => a.topic));
      expect(campTopics.size).toBeGreaterThanOrEqual(5);

      for (const item of list) {
        const hanCount = parseTextToTokens(item.text, zrm).filter((t) => t.isHan).length;
        expect(hanCount).toBeGreaterThanOrEqual(50);
        expect(hanCount).toBeLessThanOrEqual(120);
        expect(getArticleTopicLabel(item)).toBeTruthy();
      }
    }
  });

  it('cycles through an entire camp without repeating before reshuffling', () => {
    const pool = PRESET_CORPUS.nasal;
    const seenIds: string[] = [];
    let recentIds: string[] = [];
    let currentId: string | undefined;
    let currentTopic = undefined;

    for (let i = 0; i < pool.length; i++) {
      const res = pickNextArticle('nasal', {
        currentId,
        currentTopic,
        recentIds
      });
      expect(seenIds).not.toContain(res.article.id);
      seenIds.push(res.article.id);
      recentIds = res.nextRecentIds;
      currentId = res.article.id;
      currentTopic = res.article.topic;
    }

    expect(seenIds.length).toBe(pool.length);

    // Next pick after full cycle resets pool but still avoids immediate repeat of currentId
    const afterReset = pickNextArticle('nasal', {
      currentId,
      currentTopic,
      recentIds
    });
    expect(afterReset.article.id).not.toBe(currentId);
    expect(afterReset.nextRecentIds).toEqual([afterReset.article.id]);

    // Manual selection marks article visited without duplicating
    const visited = markArticleVisited(['mixed-tech-1'], 'mixed-city-1');
    expect(visited).toEqual(['mixed-tech-1', 'mixed-city-1']);
    expect(markArticleVisited(visited, 'mixed-city-1')).toEqual(visited);
  });

  it('builds multi-topic 60s clinical passages without repeating the opening paragraph', () => {
    const first = pickMultiTopicClinicalArticles(8, []);
    expect(first.articles.length).toBe(8);
    const firstTopics = new Set(first.articles.map((a) => a.topic));
    expect(firstTopics.size).toBe(6);

    const second = pickMultiTopicClinicalArticles(8, first.nextRecentLeadIds);
    expect(second.articles[0].id).not.toBe(first.articles[0].id);

    const passage = buildClinicalPassage();
    const hanCount = parseTextToTokens(passage.text, getScheme('zrm')).filter(
      (t) => t.isHan
    ).length;
    expect(hanCount).toBeGreaterThanOrEqual(450);
    expect(getArticleTopicLabel(passage)).toBe('60s 压测');
  });
});
