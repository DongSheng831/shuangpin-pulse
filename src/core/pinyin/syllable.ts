export interface ParsedSyllable {
  initial: string;
  final: string;
  full: string;
}

const ZERO_INITIAL_FINALS = new Set([
  'a', 'o', 'e', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'er'
]);

const VALID_SINGLE_INITIALS = new Set([
  'b', 'p', 'm', 'f', 'd', 't', 'n', 'l',
  'g', 'k', 'h', 'j', 'q', 'x',
  'r', 'z', 'c', 's', 'y', 'w'
]);

export function normalizePinyin(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[āáǎà]/g, 'a')
    .replace(/[ōóǒò]/g, 'o')
    .replace(/[ēéěè]/g, 'e')
    .replace(/[īíǐì]/g, 'i')
    .replace(/[ūúǔù]/g, 'u')
    .replace(/[ǖǘǚǜü]/g, 'v')
    .replace(/[^a-zv]/g, '');
}

export function splitSyllable(rawPinyin: string): ParsedSyllable | null {
  const py = normalizePinyin(rawPinyin);
  if (!py) return null;

  // Reject non-standard interjections like m, n, ng, hm, hng
  if (!/[aeiouv]/.test(py)) return null;

  if (ZERO_INITIAL_FINALS.has(py)) {
    return { initial: '', final: py, full: py };
  }

  if (py.startsWith('y')) {
    if (py === 'yi') return { initial: 'y', final: 'i', full: py };
    if (py === 'yin') return { initial: 'y', final: 'in', full: py };
    if (py === 'ying') return { initial: 'y', final: 'ing', full: py };
    if (py === 'yu') return { initial: 'y', final: 'u', full: py };
    if (py === 'yue') return { initial: 'y', final: 'ue', full: py };
    if (py === 'yuan') return { initial: 'y', final: 'uan', full: py };
    if (py === 'yun') return { initial: 'y', final: 'un', full: py };
    if (py === 'ye') return { initial: 'y', final: 'e', full: py };
    if (py === 'yo') return { initial: 'y', final: 'o', full: py };
    if (py === 'yong') return { initial: 'y', final: 'ong', full: py };
    const rest = py.slice(1);
    return rest ? { initial: 'y', final: rest, full: py } : null;
  }

  if (py.startsWith('w')) {
    if (py === 'wu') return { initial: 'w', final: 'u', full: py };
    const rest = py.slice(1);
    return rest ? { initial: 'w', final: rest, full: py } : null;
  }

  let initial = '';
  let final = py;

  for (const sh of ['zh', 'ch', 'sh']) {
    if (py.startsWith(sh)) {
      initial = sh;
      final = py.slice(2);
      break;
    }
  }

  if (!initial) {
    const first = py[0];
    if (!VALID_SINGLE_INITIALS.has(first)) return null;
    initial = first;
    final = py.slice(1);
  }

  if (!final) return null;

  // j/q/x + u/ue/uan/un actually represent ü-group finals, mapped as u-group in Shuangpin
  if (initial === 'j' || initial === 'q' || initial === 'x') {
    if (final === 'v') final = 'u';
    else if (final === 've') final = 'ue';
    else if (final === 'van') final = 'uan';
    else if (final === 'vn') final = 'un';
  }

  // n/l + ue -> ve (lüe / nüe)
  if (initial === 'n' || initial === 'l') {
    if (final === 'ue') final = 've';
  }

  return { initial, final, full: py };
}
