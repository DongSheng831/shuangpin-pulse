import { describe, expect, it } from 'vitest';
import { encodeSyllable } from '../src/core/pinyin/encoder';
import {
  customSchemeToRuntime,
  validateCustomSchemeJson
} from '../src/core/schemes/customSchemes';
import { getScheme } from '../src/core/schemes/registry';
import {
  ALL_PINYIN_TILES,
  applyDefaultSingleInitials,
  createEmptyVisualState,
  detectVisualCollisions,
  getVisualBuilderProgress,
  placeTileOnKey,
  removeTileFromCanvas,
  schemeToVisualState,
  toggleSemicolonKey,
  visualStateToCustomScheme
} from '../src/core/schemes/visualBuilder';

describe('Visual Shuangpin Scheme Builder', () => {
  it('starts with a completely blank keyboard canvas and 37 core tiles', () => {
    const empty = createEmptyVisualState();
    expect(ALL_PINYIN_TILES).toHaveLength(37);
    expect(Object.keys(empty.initials)).toHaveLength(0);
    expect(Object.keys(empty.finals)).toHaveLength(0);
    const prog = getVisualBuilderProgress(empty);
    expect(prog.placedRetroflex).toBe(0);
    expect(prog.placedRequiredFinals).toBe(0);
    expect(prog.readyToSave).toBe(false);
  });

  it('places, moves, removes tiles and cleans up semicolon bindings when 27-key mode is turned off', () => {
    let state = createEmptyVisualState();
    state = placeTileOnKey(state, { kind: 'final', value: 'ing' }, ';');
    expect(state.usesSemicolon).toBe(true);
    expect(state.finals.ing).toBe(';');

    state = placeTileOnKey(state, { kind: 'initial', value: 'b' }, 'q');
    expect(state.initials.b).toBe('q');

    state = toggleSemicolonKey(state, false);
    expect(state.usesSemicolon).toBe(false);
    expect(state.finals.ing).toBeUndefined();
    expect(state.initials.b).toBe('q');

    state = removeTileFromCanvas(state, { kind: 'initial', value: 'b' });
    expect(state.initials.b).toBeUndefined();
  });

  it('applies all 20 default single initials in one step without overwriting retroflex or finals', () => {
    let state = createEmptyVisualState();
    state = placeTileOnKey(state, { kind: 'initial', value: 'zh' }, 'v');
    state = placeTileOnKey(state, { kind: 'final', value: 'ang' }, 'h');
    state = applyDefaultSingleInitials(state);
    expect(state.initials.zh).toBe('v');
    expect(state.finals.ang).toBe('h');
    expect(getVisualBuilderProgress(state).placedSingleInitials).toBe(20);
  });

  it('round-trips built-in schemes (including MS with ;) with 0 collisions and passes 4-gate validation', () => {
    for (const id of ['zrm', 'xiaohe', 'ms', 'sogou'] as const) {
      const builtIn = getScheme(id);
      const vs = schemeToVisualState(builtIn, { asTemplate: true });
      // Standard self-mapped single initials (b/p/m/f...) do not clutter the canvas
      expect(Object.keys(vs.initials).sort()).toEqual(['ch', 'sh', 'zh']);
      const prog = getVisualBuilderProgress(vs);
      expect(prog.readyToSave).toBe(true);

      const cols = detectVisualCollisions(vs);
      expect(cols.totalCollisions, `${id} should have 0 collisions`).toBe(0);

      const custom = visualStateToCustomScheme(vs);
      const validation = validateCustomSchemeJson(JSON.stringify(custom), []);
      expect(validation.valid).toBe(true);

      const runtime = customSchemeToRuntime(validation.scheme!);
      expect(encodeSyllable('ba', runtime)?.code).toBe('ba');
      expect(encodeSyllable('fa', runtime)?.code).toBe('fa');
      if (id === 'ms') {
        expect(runtime.usesSemicolon).toBe(true);
        expect(encodeSyllable('jing', runtime)?.code).toBe('j;');
      }
    }
  });

  it('detects true syllable collisions when conflicting finals share a key', () => {
    const zrm = getScheme('zrm');
    let vs = schemeToVisualState(zrm, { asTemplate: true });
    expect(detectVisualCollisions(vs).totalCollisions).toBe(0);

    // Move `ang` onto `j` (which already holds `an`) -> causes ban/bang etc. collisions
    vs = placeTileOnKey(vs, { kind: 'final', value: 'ang' }, 'j');
    const report = detectVisualCollisions(vs);
    expect(report.totalCollisions).toBeGreaterThan(0);
    expect(report.collisionsByKey.j?.length).toBeGreaterThan(0);
    expect(
      report.collisions.some(
        (c) => c.syllables.includes('ban') && c.syllables.includes('bang')
      )
    ).toBe(true);
  });
});
