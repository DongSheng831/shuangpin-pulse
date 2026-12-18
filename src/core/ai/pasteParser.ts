export type ParsePastedAiOutput =
  | {
      ok: true;
      text: string;
      title?: string;
      focus?: string;
      rootCauseAnalysis?: string;
      fixTips?: string[];
      extractedFromJson: boolean;
    }
  | {
      ok: false;
      error: string;
    };

const DRILL_FIELD_KEYS = [
  'targetedDrillText',
  'drillText',
  'article',
  'content',
  'text'
] as const;

const KNOWN_JSON_KEYS_RE =
  /"(targetedDrillText|drillText|article|content|text|rootCauseAnalysis|fixTips|comment|tips)"\s*:/;

function countChineseChars(text: string): number {
  return (text.match(/[\u4e00-\u9fa5]/g) || []).length;
}

export function cleanDrillText(rawText: string): string {
  return String(rawText || '')
    .replace(/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/```[a-zA-Z]*\s*/g, '')
    .replace(/```/g, '')
    .replace(/\\r\\n|\\n|\\r/g, ' ')
    .replace(/\\t/g, ' ')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function stripOuterShell(raw: string): string {
  return String(raw || '')
    .replace(/```(?:json)?\s*([\s\S]*?)```/gi, '$1')
    .trim();
}

function tryParseJsonCandidate(candidate: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(candidate) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Retry after removing trailing commas before } or ]
    try {
      const normalized = candidate.replace(/,\s*([}\]])/g, '$1');
      const parsed = JSON.parse(normalized) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function extractFieldByRegex(source: string, key: string): string | undefined {
  // Match `"key": "..."` even if the closing quote has unescaped inner quotes or truncation
  const startRe = new RegExp(`"${key}"\\s*:\\s*"`, 'i');
  const startMatch = startRe.exec(source);
  if (!startMatch) return undefined;

  const afterOpenQuote = source.slice(startMatch.index + startMatch[0].length);
  // Stop before next JSON key, array/object boundary, or clean closing quote
  const endRe =
    /"\s*(?:,\s*"(?:targetedDrillText|drillText|article|content|text|rootCauseAnalysis|fixTips|comment|tips|title|focus)"\s*:|\s*[}\]])/;
  const endMatch = endRe.exec(afterOpenQuote);
  if (endMatch) {
    return afterOpenQuote.slice(0, endMatch.index);
  }

  // Fallback for truncated JSON: strip trailing quote / brace if present
  return afterOpenQuote.replace(/["}\s]+$/, '');
}

function extractTipsByRegex(source: string): string[] | undefined {
  const arrMatch = source.match(/"(?:fixTips|tips)"\s*:\s*\[([\s\S]*?)(?:\]|$)/i);
  if (!arrMatch) return undefined;
  const items: string[] = [];
  const itemRe = /"((?:[^"\\]|\\.)*)"/g;
  let m: RegExpExecArray | null;
  while ((m = itemRe.exec(arrMatch[1])) !== null) {
    const cleaned = cleanDrillText(m[1]);
    if (cleaned) items.push(cleaned);
    if (items.length >= 3) break;
  }
  return items.length > 0 ? items : undefined;
}

/**
 * Smart fault-tolerant parser for "粘贴 AI 短文开练":
 * 1. Strips Markdown code fences & chatter, parses `{ ... }` JSON.
 * 2. Extracts `targetedDrillText` (or `drillText`/`article`/`content`/`text`) + optional `rootCauseAnalysis` & `fixTips`.
 * 3. Falls back to regex extraction when AI returns malformed/truncated JSON.
 * 4. Accepts plain Chinese paragraphs and rejects pure code/corrupted JSON.
 */
export function parsePastedAiText(raw: string): ParsePastedAiOutput {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { ok: false, error: '请先粘贴外部 AI 返回的内容或中文短文' };
  }

  const stripped = stripOuterShell(trimmed);
  const firstBrace = stripped.indexOf('{');
  const lastBrace = stripped.lastIndexOf('}');
  const looksLikeJson =
    firstBrace !== -1 || KNOWN_JSON_KEYS_RE.test(stripped);

  // 1. Try clean JSON parse when braces exist
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const jsonSlice = stripped.slice(firstBrace, lastBrace + 1);
    const obj = tryParseJsonCandidate(jsonSlice);
    if (obj) {
      let rawDrill = '';
      for (const key of DRILL_FIELD_KEYS) {
        const val = obj[key];
        if (typeof val === 'string' && val.trim()) {
          rawDrill = val;
          break;
        }
      }
      const cleanedText = cleanDrillText(rawDrill);
      if (countChineseChars(cleanedText) < 10) {
        return {
          ok: false,
          error: '未在 JSON 中找到有效的中文短文，请重新复制完整内容'
        };
      }

      const rawRoot =
        typeof obj.rootCauseAnalysis === 'string'
          ? obj.rootCauseAnalysis
          : typeof obj.comment === 'string'
            ? obj.comment
            : undefined;
      const rawTips = Array.isArray(obj.fixTips)
        ? obj.fixTips
        : Array.isArray(obj.tips)
          ? obj.tips
          : undefined;
      const fixTips = rawTips
        ? rawTips.map((t) => cleanDrillText(String(t))).filter(Boolean).slice(0, 3)
        : undefined;

      return {
        ok: true,
        text: cleanedText,
        title: typeof obj.title === 'string' ? cleanDrillText(obj.title) : undefined,
        focus: typeof obj.focus === 'string' ? cleanDrillText(obj.focus) : undefined,
        rootCauseAnalysis: rawRoot ? cleanDrillText(rawRoot) : undefined,
        fixTips: fixTips && fixTips.length > 0 ? fixTips : undefined,
        extractedFromJson: true
      };
    }
  }

  // 2. Malformed / truncated JSON regex fallback (never leak `{}` or keys into typing stage)
  if (looksLikeJson) {
    let rawDrill = '';
    for (const key of DRILL_FIELD_KEYS) {
      const extracted = extractFieldByRegex(stripped, key);
      if (extracted && countChineseChars(cleanDrillText(extracted)) >= 10) {
        rawDrill = extracted;
        break;
      }
    }

    const cleanedText = cleanDrillText(rawDrill);
    if (countChineseChars(cleanedText) >= 10) {
      const rawRoot =
        extractFieldByRegex(stripped, 'rootCauseAnalysis') ||
        extractFieldByRegex(stripped, 'comment');
      const fixTips = extractTipsByRegex(stripped);
      return {
        ok: true,
        text: cleanedText,
        rootCauseAnalysis: rawRoot ? cleanDrillText(rawRoot) : undefined,
        fixTips,
        extractedFromJson: true
      };
    }

    return {
      ok: false,
      error: '粘贴内容为损坏的 JSON 或代码片段，未能提取有效中文短文，请重新复制'
    };
  }

  // 3. Plain Chinese text
  const plainCleaned = cleanDrillText(stripped);
  if (countChineseChars(plainCleaned) < 10) {
    return {
      ok: false,
      error: '请至少粘贴 10 个以上的有效中文汉字短文'
    };
  }

  return {
    ok: true,
    text: plainCleaned,
    extractedFromJson: false
  };
}
