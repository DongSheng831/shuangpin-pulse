export type BuiltInSchemeId = 'zrm' | 'xiaohe' | 'ms' | 'sogou' | 'abc';

export type CustomSchemeId = `custom_${string}`;

export type SchemeId = BuiltInSchemeId | CustomSchemeId;

export type ZeroInitialMode = 'double_or_first_final' | 'fixed_o';

export type CustomZeroInitialMode = 'fixed_key' | 'first_letter' | 'custom_map';

export interface CustomZeroInitialConfig {
  mode: CustomZeroInitialMode;
  fixedKey?: string;
  overrides?: Record<string, string>;
}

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
  isCustom?: boolean;
  author?: string;
  customZeroInitial?: CustomZeroInitialConfig;
  summaryRule: string;
  previewBadges: string[];
  initials: Record<string, string>;
  finals: Record<string, string>;
  keyLabels: Record<string, KeyLabelInfo>;
}
