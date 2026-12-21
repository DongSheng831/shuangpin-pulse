import type { ShuangpinScheme } from '../schemes/types';

export type CampCategory = 'mixed' | 'nasal' | 'retroflex' | 'nlfh' | 'scheme_keys';

export type TopicGenre = 'tech' | 'city' | 'work' | 'science' | 'craft' | 'story';

export const TOPIC_ORDER: TopicGenre[] = [
  'tech',
  'city',
  'work',
  'science',
  'craft',
  'story'
];

export const TOPIC_META: Record<TopicGenre, { label: string; fullName: string }> = {
  tech: { label: '科技观察', fullName: '科技与开发' },
  city: { label: '城市日常', fullName: '城市与日常' },
  work: { label: '职场商业', fullName: '职场与商业' },
  science: { label: '科普自然', fullName: '科普与自然' },
  craft: { label: '器物美学', fullName: '器物与美学' },
  story: { label: '叙事片段', fullName: '叙事与片段' }
};

export interface ArticleItem {
  id: string;
  title: string;
  topic: TopicGenre;
  topicLabel?: string;
  focus: string;
  text: string;
}

export const CAMP_META: { id: CampCategory; label: string }[] = [
  { id: 'mixed', label: '综合摸底' },
  { id: 'nasal', label: '前后鼻音' },
  { id: 'retroflex', label: '平翘舌' },
  { id: 'nlfh', label: 'n/l & f/h' },
  { id: 'scheme_keys', label: '方案盲区' }
];

export function getArticleTopicLabel(article: Pick<ArticleItem, 'topic' | 'topicLabel'>): string {
  if (article.topicLabel) return article.topicLabel;
  return TOPIC_META[article.topic]?.label || '综合阅读';
}

export function formatFocusForScheme(
  cat: CampCategory,
  baseFocus: string,
  scheme: ShuangpinScheme
): string {
  if (cat === 'retroflex') {
    const zh = scheme.initials.zh.toUpperCase();
    const ch = scheme.initials.ch.toUpperCase();
    const sh = scheme.initials.sh.toUpperCase();
    return `${baseFocus}（当前方案：zh→${zh} · ch→${ch} · sh→${sh}）`;
  }
  if (cat === 'scheme_keys') {
    const ue = scheme.finals.ue.toUpperCase();
    const ing = scheme.finals.ing.toUpperCase();
    const uang = scheme.finals.uang.toUpperCase();
    const ong = scheme.finals.ong.toUpperCase();
    return `${scheme.name}盲区强化：üe(${ue}) · ing(${ing}) · uang(${uang}) · ong(${ong})`;
  }
  return baseFocus;
}
