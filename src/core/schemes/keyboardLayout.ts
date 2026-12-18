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

/**
 * Physical staggered QWERTY key coordinates [row, col] for Euclidean distance checks.
 * Row 0 offset: 0, Row 1 offset: 0.25, Row 2 offset: 0.75.
 */
export const KEY_COORDS: Record<string, [number, number]> = {
  q: [0, 0], w: [0, 1], e: [0, 2], r: [0, 3], t: [0, 4],
  y: [0, 5], u: [0, 6], i: [0, 7], o: [0, 8], p: [0, 9],
  a: [1, 0.25], s: [1, 1.25], d: [1, 2.25], f: [1, 3.25], g: [1, 4.25],
  h: [1, 5.25], j: [1, 6.25], k: [1, 7.25], l: [1, 8.25], ';': [1, 9.25],
  z: [2, 0.75], x: [2, 1.75], c: [2, 2.75], v: [2, 3.75], b: [2, 4.75],
  n: [2, 5.75], m: [2, 6.75]
};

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

export function getKeyDistance(a: string, b: string): number {
  const ca = KEY_COORDS[a.toLowerCase()];
  const cb = KEY_COORDS[b.toLowerCase()];
  if (!ca || !cb) return Infinity;
  return Math.hypot(ca[0] - cb[0], ca[1] - cb[1]);
}

export function isAdjacentKey(a: string, b: string): boolean {
  if (!a || !b) return false;
  const la = a.toLowerCase();
  const lb = b.toLowerCase();
  if (la === lb) return false;
  const neighbors = KEY_ADJACENCY[la];
  if (neighbors && neighbors.includes(lb)) return true;
  const dist = getKeyDistance(la, lb);
  return Number.isFinite(dist) && dist <= 1.38;
}
