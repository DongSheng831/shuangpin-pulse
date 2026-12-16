export const KEYBOARD_ROWS_26: string[][] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm']
];

export const KEYBOARD_ROWS_27: string[][] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm']
];

/** QWERTY physical adjacency map including semicolon (;) for MS / Sogou schemes. */
export const KEY_ADJACENCY: Record<string, string> = {
  q: 'wa',
  w: 'qeas',
  e: 'wrds',
  r: 'etfd',
  t: 'rygf',
  y: 'tuhg',
  u: 'yijh',
  i: 'uokj',
  o: 'iplk;',
  p: 'ol;',
  a: 'qwsz',
  s: 'wedxza',
  d: 'erfcxs',
  f: 'rtgvcd',
  g: 'tyhbvf',
  h: 'yujnbg',
  j: 'uikmnh',
  k: 'iolmj',
  l: 'opk;',
  ';': 'lpo',
  z: 'asx',
  x: 'zsdc',
  c: 'xdfv',
  v: 'cfgb',
  b: 'vghn',
  n: 'bhjm',
  m: 'njk'
};

export function getKeyboardRows(usesSemicolon: boolean): string[][] {
  return usesSemicolon ? KEYBOARD_ROWS_27 : KEYBOARD_ROWS_26;
}

export function isAdjacentKey(a: string, b: string): boolean {
  if (!a || !b) return false;
  const neighbors = KEY_ADJACENCY[a.toLowerCase()];
  return Boolean(neighbors && neighbors.includes(b.toLowerCase()));
}
