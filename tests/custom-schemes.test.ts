import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleWeeklyBoardRequest } from '../api/weekly-board';
import {
  getBoardSchemeBadgeLabel,
  toDbScheme
} from '../src/core/leaderboard/clinicalService';
import {
  createDefaultArchive,
  normalizeArchive
} from '../src/core/memory/db';
import { encodeSyllable } from '../src/core/pinyin/encoder';
import {
  CUSTOM_SCHEMES_STORAGE_KEY,
  customSchemeToRuntime,
  deleteCustomScheme,
  encodeZeroInitial,
  loadCustomSchemes,
  sanitizeBoardSchemeName,
  saveCustomSchemes,
  STANDARD_CUSTOM_SCHEME_TEMPLATE,
  STANDARD_CUSTOM_SCHEME_TEMPLATE_JSON,
  upsertCustomScheme,
  validateCustomSchemeJson,
  type CustomShuangpinScheme
} from '../src/core/schemes/customSchemes';
import { mergeArchives } from '../src/core/sync/mergeArchives';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    }
  };
  vi.stubGlobal('localStorage', mockStorage);
  return mockStorage;
}

describe('Custom Shuangpin Schemes & Weekly Board Open Access', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('encodes zero-initial syllables across overrides, fixed_key, first_letter, and custom_map', () => {
    const finals = STANDARD_CUSTOM_SCHEME_TEMPLATE.finals;

    // 1. overrides highest priority
    expect(
      encodeZeroInitial('ang', {
        finals,
        zeroInitial: {
          mode: 'fixed_key',
          fixedKey: 'o',
          overrides: { ang: ';h' }
        }
      })
    ).toBe(';h');

    // 2. fixed_key (including semicolon fixedKey)
    expect(
      encodeZeroInitial('an', {
        finals,
        zeroInitial: { mode: 'fixed_key', fixedKey: ';' }
      })
    ).toBe(';j');

    // 3. first_letter: 1-char double, 2-char as-is, 3-char first + final
    expect(
      encodeZeroInitial('a', {
        finals,
        zeroInitial: { mode: 'first_letter' }
      })
    ).toBe('aa');
    expect(
      encodeZeroInitial('ai', {
        finals,
        zeroInitial: { mode: 'first_letter' }
      })
    ).toBe('ai');
    expect(
      encodeZeroInitial('ang', {
        finals,
        zeroInitial: { mode: 'first_letter' }
      })
    ).toBe('ah');

    // 4. custom_map safe fallback without crashing when unmapped
    expect(
      encodeZeroInitial('eng', {
        finals,
        zeroInitial: { mode: 'custom_map', overrides: { a: 'oa' } }
      })
    ).toBe('eg');
  });

  it('supports semicolon in both initial and final positions and detects usesSemicolon', () => {
    const customWithSemicolon: CustomShuangpinScheme = {
      ...STANDARD_CUSTOM_SCHEME_TEMPLATE,
      id: 'semi_test',
      name: '分号测试',
      initials: {
        zh: ';',
        ch: 'i',
        sh: 'u'
      },
      finals: {
        ...STANDARD_CUSTOM_SCHEME_TEMPLATE.finals,
        ing: ';'
      },
      zeroInitial: {
        mode: 'fixed_key',
        fixedKey: ';'
      }
    };

    const runtime = customSchemeToRuntime(customWithSemicolon);
    expect(runtime.id).toBe('custom_semi_test');
    expect(runtime.usesSemicolon).toBe(true);
    expect(encodeSyllable('zhong', runtime)?.code).toBe(';s');
    expect(encodeSyllable('jing', runtime)?.code).toBe('j;');
    expect(encodeSyllable('ang', runtime)?.code).toBe(';h');
  });

  it('enforces all 4 import validation gates accurately', () => {
    // Gate 1: invalid JSON, wrong version, >12 char name, HTML injection
    expect(validateCustomSchemeJson('{bad json').gates.format.passed).toBe(false);

    const badVer = { ...STANDARD_CUSTOM_SCHEME_TEMPLATE, version: 2 };
    expect(validateCustomSchemeJson(JSON.stringify(badVer)).gates.format.passed).toBe(false);

    const longName = {
      ...STANDARD_CUSTOM_SCHEME_TEMPLATE,
      name: '一二三四五六七八九十一二三'
    };
    expect(validateCustomSchemeJson(JSON.stringify(longName)).gates.format.passed).toBe(false);

    const xssName = {
      ...STANDARD_CUSTOM_SCHEME_TEMPLATE,
      name: '<script>alert(1)</script>'
    };
    expect(validateCustomSchemeJson(JSON.stringify(xssName)).gates.format.passed).toBe(false);

    // Gate 2: missing finals lists exact missing keys
    const missingFinals = {
      ...STANDARD_CUSTOM_SCHEME_TEMPLATE,
      finals: { ...STANDARD_CUSTOM_SCHEME_TEMPLATE.finals }
    };
    delete (missingFinals.finals as Record<string, string>).iang;
    delete (missingFinals.finals as Record<string, string>).uang;
    const gate2Res = validateCustomSchemeJson(JSON.stringify(missingFinals));
    expect(gate2Res.valid).toBe(false);
    expect(gate2Res.gates.completeness.passed).toBe(false);
    expect(gate2Res.gates.completeness.message).toContain('iang');
    expect(gate2Res.gates.completeness.message).toContain('uang');

    // Gate 3: illegal multi-char or Chinese key mapping
    const badKey = {
      ...STANDARD_CUSTOM_SCHEME_TEMPLATE,
      finals: { ...STANDARD_CUSTOM_SCHEME_TEMPLATE.finals, ang: 'hh' }
    };
    const gate3Res = validateCustomSchemeJson(JSON.stringify(badKey));
    expect(gate3Res.valid).toBe(false);
    expect(gate3Res.gates.keyLegality.passed).toBe(false);

    // Gate 4: auto-prefix custom_ and duplicate ID detection
    const noPrefix = {
      ...STANDARD_CUSTOM_SCHEME_TEMPLATE,
      id: 'my_custom_layout'
    };
    const okRes = validateCustomSchemeJson(JSON.stringify(noPrefix), []);
    expect(okRes.valid).toBe(true);
    expect(okRes.scheme?.id).toBe('custom_my_custom_layout');

    const dupRes = validateCustomSchemeJson(STANDARD_CUSTOM_SCHEME_TEMPLATE_JSON, [
      STANDARD_CUSTOM_SCHEME_TEMPLATE
    ]);
    expect(dupRes.valid).toBe(true);
    expect(dupRes.duplicateDetected).toBe(true);
    expect(dupRes.suggestedNewId).toBe('custom_demo_shuangpin_2');

    const renamed = upsertCustomScheme(
      [STANDARD_CUSTOM_SCHEME_TEMPLATE],
      dupRes.scheme!,
      'rename'
    );
    expect(renamed.saved.id).toBe('custom_demo_shuangpin_2');
    expect(renamed.nextList).toHaveLength(2);
    expect(deleteCustomScheme(renamed.nextList, 'custom_demo_shuangpin_2')).toHaveLength(1);
  });

  it('safely falls back to [] when shuangpin_custom_schemes_v1 is corrupted', () => {
    installMockLocalStorage();
    localStorage.setItem(CUSTOM_SCHEMES_STORAGE_KEY, '{corrupted_json!!!');
    expect(loadCustomSchemes()).toEqual([]);

    localStorage.setItem(CUSTOM_SCHEMES_STORAGE_KEY, JSON.stringify({ notAnArray: true }));
    expect(loadCustomSchemes()).toEqual([]);

    saveCustomSchemes([STANDARD_CUSTOM_SCHEME_TEMPLATE]);
    expect(loadCustomSchemes()).toHaveLength(1);
  });

  it('preserves custom_* archive stats across normalizeArchive and mergeArchives', () => {
    const a = createDefaultArchive();
    a.keyStatsByScheme.custom_demo_shuangpin = {
      ';': { ok: 5, err: 1, totalMs: 1200, count: 6 }
    };
    const normalized = normalizeArchive(a);
    expect(normalized.keyStatsByScheme.custom_demo_shuangpin[';'].ok).toBe(5);

    const b = createDefaultArchive();
    b.keyStatsByScheme.custom_demo_shuangpin = {
      ';': { ok: 8, err: 1, totalMs: 1500, count: 9 }
    };
    const merged = mergeArchives(normalized, b);
    expect(merged.keyStatsByScheme.custom_demo_shuangpin[';'].ok).toBe(8);
  });

  it('merges custom schemes idempotently with newer-wins & deletion tombstones', () => {
    const schemeA: CustomShuangpinScheme = {
      ...STANDARD_CUSTOM_SCHEME_TEMPLATE,
      id: 'custom_alpha',
      name: '旧版Alpha',
      updatedAt: 1000
    };
    const schemeANewer: CustomShuangpinScheme = {
      ...STANDARD_CUSTOM_SCHEME_TEMPLATE,
      id: 'custom_alpha',
      name: '新版Alpha',
      updatedAt: 2000
    };
    const schemeB: CustomShuangpinScheme = {
      ...STANDARD_CUSTOM_SCHEME_TEMPLATE,
      id: 'custom_beta',
      name: 'Beta方案',
      updatedAt: 1500
    };

    const local = createDefaultArchive();
    local.customSchemes = [schemeA];
    const remote = createDefaultArchive();
    remote.customSchemes = [schemeANewer, schemeB];

    // 1. Both distinct schemes preserved, newer edit overwrites older edit
    const merged1 = mergeArchives(local, remote);
    expect(merged1.customSchemes).toHaveLength(2);
    expect(merged1.customSchemes?.find((s) => s.id === 'custom_alpha')?.name).toBe('新版Alpha');
    expect(merged1.customSchemes?.find((s) => s.id === 'custom_beta')?.name).toBe('Beta方案');

    // 2. Cross-device deletion tombstone removes schemeB and stays idempotent
    const localDeleted = createDefaultArchive();
    localDeleted.customSchemes = [schemeANewer];
    localDeleted.deletedCustomSchemeIds = { custom_beta: 2500 };

    const merged2 = mergeArchives(localDeleted, merged1);
    expect(merged2.customSchemes?.map((s) => s.id)).toEqual(['custom_alpha']);
    expect(merged2.deletedCustomSchemeIds?.custom_beta).toBe(2500);

    // 3. Re-creating schemeB with newer updatedAt clears tombstone
    const recreatedB: CustomShuangpinScheme = {
      ...schemeB,
      name: '复活Beta',
      updatedAt: 3000
    };
    const localRecreated = createDefaultArchive();
    localRecreated.customSchemes = [recreatedB];
    const merged3 = mergeArchives(localRecreated, merged2);
    expect(merged3.customSchemes?.find((s) => s.id === 'custom_beta')?.name).toBe('复活Beta');
    expect(merged3.deletedCustomSchemeIds?.custom_beta).toBeUndefined();
  });

  it('supports custom and all schemes in weekly board API & clinicalService', async () => {
    expect(toDbScheme('custom_demo_shuangpin')).toBe('custom');
    expect(sanitizeBoardSchemeName('<b>首右双排123456789</b>')).toBe('首右双排123456');

    // Legacy historical records without schemeName map cleanly to built-in Chinese names
    expect(getBoardSchemeBadgeLabel('xiaohe', null)).toBe('小鹤双拼');
    expect(getBoardSchemeBadgeLabel('ziranma', undefined)).toBe('自然码');
    expect(getBoardSchemeBadgeLabel('ms', null)).toBe('微软双拼');
    expect(getBoardSchemeBadgeLabel('sougou', null)).toBe('搜狗双拼');
    expect(getBoardSchemeBadgeLabel('abc', null)).toBe('智能ABC');
    expect(getBoardSchemeBadgeLabel('custom', '<b>首右双排</b>')).toBe('首右双排');
    expect(getBoardSchemeBadgeLabel('custom', null)).toBe('自定义方案');

    const mockFetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify([
            {
              rank_no: 1,
              callsign: '玩家A',
              scheme: 'custom',
              custom_scheme_name: '<i>首右双排</i>',
              week_key: '2026-W52',
              wpm: 112.5,
              accuracy: 98.5,
              submitted_at: '2026-12-26T08:00:00Z'
            },
            {
              rank_no: 2,
              callsign: '玩家A',
              scheme: 'xiaohe',
              custom_scheme_name: null,
              week_key: '2026-W52',
              wpm: 105.0,
              accuracy: 97.0,
              submitted_at: '2026-12-26T07:00:00Z'
            },
            {
              rank_no: 3,
              callsign: '玩家B',
              scheme: 'ziranma',
              custom_scheme_name: null,
              week_key: '2026-W52',
              wpm: 108.0,
              accuracy: 99.0,
              submitted_at: '2026-12-26T07:30:00Z'
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    const env = {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_ANON_KEY: 'anon-key'
    };

    const allResp = await handleWeeklyBoardRequest(
      new Request('https://shuangpinpulse.cc/api/weekly-board?scheme=all&week=2026-W52'),
      env,
      mockFetch
    );
    expect(allResp.status).toBe(200);
    const allJson = (await allResp.json()) as {
      ok: boolean;
      entries: Array<{
        rank_no: number;
        callsign: string;
        scheme_name: string | null;
        schemeName: string | null;
      }>;
    };
    expect(allJson.ok).toBe(true);
    expect(allJson.entries).toHaveLength(2);
    expect(allJson.entries[0].callsign).toBe('玩家A');
    expect(allJson.entries[0].scheme_name).toBe('首右双排');
    expect(allJson.entries[0].schemeName).toBe('首右双排');
    expect(allJson.entries[1].rank_no).toBe(2);
    expect(allJson.entries[1].callsign).toBe('玩家B');
    expect(allJson.entries[1].schemeName).toBeNull();

    const customResp = await handleWeeklyBoardRequest(
      new Request('https://shuangpinpulse.cc/api/weekly-board?scheme=custom&week=2026-W52'),
      env,
      mockFetch
    );
    expect(customResp.status).toBe(200);
  });
});
