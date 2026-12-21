import { SPECIALIZED_CORPUS } from './campCorpus';
import type { ArticleItem, CampCategory } from './meta';
import { MIXED_ARTICLES } from './mixedCorpus';

export * from './meta';

export const PRESET_CORPUS: Record<CampCategory, ArticleItem[]> = {
  mixed: MIXED_ARTICLES,
  ...SPECIALIZED_CORPUS
};
