import { describe, expect, it } from 'vitest';
import {
  getKeyStereoPan,
  isValidSoundMode,
  normalizeSoundMode,
  playCompletionChime,
  playKeySound,
  playKeyUpSound,
  SOUND_MODE_LABEL,
  SOUND_MODE_ORDER
} from '../src/core/audio/keySound';
import { SOUND_SPRITES, type ActiveSoundMode } from '../src/core/audio/soundSprites';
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
  it('supports 4 real-switch sound modes, stereo panning, and valid local MP3 sprites', () => {
    expect(SOUND_MODE_ORDER).toEqual([
      'mahjong',
      'clicky',
      'tactile',
      'mute'
    ]);
    expect(SOUND_MODE_LABEL.mahjong).toBe('麻将音');
    expect(SOUND_MODE_LABEL.clicky).toBe('青轴');
    expect(SOUND_MODE_LABEL.tactile).toBe('茶轴');
    expect(normalizeSoundMode('silent')).toBe('clicky');
    expect(normalizeSoundMode('typewriter')).toBe('clicky');
    expect(normalizeSoundMode('tactile')).toBe('tactile');
    expect(normalizeSoundMode('unknown')).toBe('mahjong');

    expect(getKeyStereoPan('q')).toBeLessThan(0);
    expect(getKeyStereoPan('p')).toBeGreaterThan(0);
    expect(getKeyStereoPan('Space')).toBe(0);
    expect(getKeyStereoPan('q')).toBeGreaterThanOrEqual(-0.25);
    expect(getKeyStereoPan('p')).toBeLessThanOrEqual(0.25);

    for (const mode of SOUND_MODE_ORDER) {
      expect(isValidSoundMode(mode)).toBe(true);
      expect(SOUND_MODE_LABEL[mode]).toBeTruthy();
      expect(() => playKeySound(mode, 'initial', 'q')).not.toThrow();
      expect(() => playKeySound(mode, 'final', 'Space')).not.toThrow();
      expect(() => playKeySound(mode, 'error', 'p')).not.toThrow();
      expect(() => playKeyUpSound(mode, 'q')).not.toThrow();
      expect(() => playCompletionChime(mode)).not.toThrow();
    }
    expect(isValidSoundMode('silent')).toBe(false);
    expect(isValidSoundMode('typewriter')).toBe(false);
    expect(isValidSoundMode(null)).toBe(false);

    const activeModes: ActiveSoundMode[] = ['mahjong', 'clicky', 'tactile'];
    for (const m of activeModes) {
      const sprite = SOUND_SPRITES[m];
      expect(sprite.url).toBe(`/sounds/${m}.mp3`);
      expect(sprite.alpha.length).toBeGreaterThanOrEqual(8);
      for (const slice of [...sprite.alpha, sprite.space, sprite.enter, sprite.backspace]) {
        expect(slice.down[0]).toBeGreaterThanOrEqual(0);
        expect(slice.down[1]).toBeGreaterThan(0.02);
        expect(slice.up[0]).toBeGreaterThan(slice.down[0]);
        expect(slice.up[1]).toBeGreaterThan(0.02);
      }
    }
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
