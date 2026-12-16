export type SchemeId = 'zrm' | 'xiaohe' | 'ms' | 'sogou' | 'abc';

export type ZeroInitialMode = 'double_or_first_final' | 'fixed_o';

export interface KeyLabelInfo {
  sub: string;
  sh: string;
}

export interface ShuangpinScheme {
  id: SchemeId;
  name: string;
  shortName: string;
  englishName: string;
  usesSemicolon: boolean;
  zeroInitialMode: ZeroInitialMode;
  summaryRule: string;
  previewBadges: string[];
  initials: Record<string, string>;
  finals: Record<string, string>;
  keyLabels: Record<string, KeyLabelInfo>;
}
