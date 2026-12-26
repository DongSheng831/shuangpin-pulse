import React, { useEffect, useMemo, useRef, useState } from 'react';
import { parseTextToTokens, type HanToken } from '../core/pinyin/encoder';
import {
  customSchemeToRuntime,
  validateCustomSchemeJson,
  type CustomShuangpinScheme,
  type ZeroInitialMode
} from '../core/schemes/customSchemes';
import { getKeyboardRows } from '../core/schemes/keyboardLayout';
import { listSchemes } from '../core/schemes/registry';
import {
  ALL_PINYIN_TILES,
  createEmptyVisualState,
  detectVisualCollisions,
  getVisualBuilderProgress,
  placeTileOnKey,
  removeTileFromCanvas,
  schemeToVisualState,
  TILE_GROUPS,
  toggleSemicolonKey,
  visualStateToCustomScheme,
  ZERO_INITIAL_SYLLABLES,
  type PinyinTileDef,
  type TileGroupKey,
  type TileKind,
  type VisualBuilderState
} from '../core/schemes/visualBuilder';

interface VisualSchemeBuilderProps {
  initialScheme: CustomShuangpinScheme | null;
  existingSchemes: CustomShuangpinScheme[];
  onSaveAndEnable: (
    scheme: CustomShuangpinScheme,
    dupStrategy: 'overwrite' | 'rename'
  ) => void;
  onExportToJsonTab: (jsonText: string) => void;
  onCancel: () => void;
  onToast: (msg: string) => void;
}

const TRIAL_TEXT = '双拼诊';

export const VisualSchemeBuilder: React.FC<VisualSchemeBuilderProps> = ({
  initialScheme,
  existingSchemes,
  onSaveAndEnable,
  onExportToJsonTab,
  onCancel,
  onToast
}) => {
  const [state, setState] = useState<VisualBuilderState>(() =>
    initialScheme
      ? schemeToVisualState(initialScheme)
      : createEmptyVisualState()
  );

  useEffect(() => {
    if (initialScheme) {
      setState(schemeToVisualState(initialScheme));
    }
  }, [initialScheme]);

  const [selectedTile, setSelectedTile] = useState<{
    kind: TileKind;
    value: string;
    label: string;
  } | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const [activeGroup, setActiveGroup] = useState<'all' | TileGroupKey>('all');
  const [onlyUnplaced, setOnlyUnplaced] = useState(false);
  const [overridesExpanded, setOverridesExpanded] = useState(false);
  const [dupStrategy, setDupStrategy] = useState<'overwrite' | 'rename'>('overwrite');
  const [saveError, setSaveError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  // Pre-save live typing trial state
  const [trialIndex, setTrialIndex] = useState(0);
  const [trialBuffer, setTrialBuffer] = useState('');
  const [trialStatus, setTrialStatus] = useState<'idle' | 'ok' | 'err' | 'done'>('idle');
  const [trialErrorMsg, setTrialErrorMsg] = useState('');
  const trialInputRef = useRef<HTMLInputElement | null>(null);

  const builtInTemplates = useMemo(
    () => listSchemes().filter((s) => ['zrm', 'xiaohe', 'ms', 'sogou'].includes(s.id)),
    []
  );

  const rows = getKeyboardRows(state.usesSemicolon);
  const progress = useMemo(() => getVisualBuilderProgress(state), [state]);
  const collisions = useMemo(() => detectVisualCollisions(state), [state]);

  const candidateScheme = useMemo(() => visualStateToCustomScheme(state), [state]);
  const candidateJson = useMemo(
    () => JSON.stringify(candidateScheme, null, 2),
    [candidateScheme]
  );
  const validation = useMemo(
    () => validateCustomSchemeJson(candidateJson, existingSchemes),
    [candidateJson, existingSchemes]
  );

  const candidateRuntime = useMemo(
    () =>
      progress.readyToSave && validation.valid && validation.scheme
        ? customSchemeToRuntime(validation.scheme)
        : null,
    [progress.readyToSave, validation]
  );

  const trialTokens = useMemo<HanToken[]>(() => {
    if (!candidateRuntime) return [];
    return parseTextToTokens(TRIAL_TEXT, candidateRuntime).filter(
      (t): t is HanToken => t.isHan
    );
  }, [candidateRuntime]);

  // Reset trial & save error when state changes
  useEffect(() => {
    setTrialIndex(0);
    setTrialBuffer('');
    setTrialStatus('idle');
    setTrialErrorMsg('');
  }, [state.initials, state.finals, state.zeroInitialMode, state.zeroFixedKey, state.zeroOverrides]);

  useEffect(() => {
    setSaveError(null);
  }, [state]);

  // Group placed tiles by keycap for fast rendering (plus any non-default remapped single initials)
  const tilesByKey = useMemo(() => {
    const map: Record<string, PinyinTileDef[]> = {};
    for (const tile of ALL_PINYIN_TILES) {
      const boundKey =
        tile.kind === 'initial'
          ? state.initials[tile.value]
          : state.finals[tile.value];
      if (!boundKey) continue;
      if (!map[boundKey]) map[boundKey] = [];
      map[boundKey].push(tile);
    }
    for (const [init, boundKey] of Object.entries(state.initials)) {
      if (init === 'zh' || init === 'ch' || init === 'sh' || !boundKey) continue;
      if (!map[boundKey]) map[boundKey] = [];
      map[boundKey].push({
        id: `initial:${init}`,
        kind: 'initial',
        value: init,
        label: init,
        group: 'single_initial',
        required: false
      });
    }
    return map;
  }, [state.initials, state.finals]);

  // Filter tray tiles
  const visibleTrayTiles = useMemo(() => {
    return ALL_PINYIN_TILES.filter((tile) => {
      if (activeGroup !== 'all' && tile.group !== activeGroup) return false;
      if (onlyUnplaced) {
        const placed =
          tile.kind === 'initial'
            ? Boolean(state.initials[tile.value])
            : Boolean(state.finals[tile.value]);
        if (placed) return false;
      }
      return true;
    });
  }, [activeGroup, onlyUnplaced, state.initials, state.finals]);

  // Physical keyboard fast-bind when a tile is selected
  useEffect(() => {
    if (!selectedTile) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName || '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedTile(null);
        return;
      }

      const keyPattern = state.usesSemicolon ? /^[a-zA-Z;]$/ : /^[a-zA-Z]$/;
      if (!keyPattern.test(e.key)) return;
      e.preventDefault();

      const targetKey = e.key.toLowerCase();
      setState((prev) => {
        const next = placeTileOnKey(prev, selectedTile, targetKey);
        // Auto-advance to the next unplaced tile in the active group
        const nextUnplaced = ALL_PINYIN_TILES.find((t) => {
          if (t.kind === selectedTile.kind && t.value === selectedTile.value) {
            return false;
          }
          if (activeGroup !== 'all' && t.group !== activeGroup) return false;
          const isPlaced =
            t.kind === 'initial'
              ? Boolean(next.initials[t.value])
              : Boolean(next.finals[t.value]);
          return !isPlaced;
        });
        setSelectedTile(
          nextUnplaced
            ? {
                kind: nextUnplaced.kind,
                value: nextUnplaced.value,
                label: nextUnplaced.label
              }
            : null
        );
        return next;
      });
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [selectedTile, state.usesSemicolon, activeGroup]);

  const handleTileDragStart = (
    e: React.DragEvent,
    tile: { kind: TileKind; value: string; label: string }
  ) => {
    e.dataTransfer.setData(
      'application/x-shuangpin-tile',
      JSON.stringify(tile)
    );
    e.dataTransfer.effectAllowed = 'move';
    setSelectedTile(tile);
  };

  const handleKeyDrop = (e: React.DragEvent, key: string) => {
    e.preventDefault();
    setDragOverKey(null);
    const raw = e.dataTransfer.getData('application/x-shuangpin-tile');
    if (!raw) return;
    try {
      const tile = JSON.parse(raw) as {
        kind: TileKind;
        value: string;
        label: string;
      };
      setState((prev) => placeTileOnKey(prev, tile, key));
      setSelectedTile(null);
    } catch {
      // Ignore malformed drag payload
    }
  };

  const handleTrayDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverKey(null);
    const raw = e.dataTransfer.getData('application/x-shuangpin-tile');
    if (!raw) return;
    try {
      const tile = JSON.parse(raw) as {
        kind: TileKind;
        value: string;
        label: string;
      };
      setState((prev) => removeTileFromCanvas(prev, tile));
      setSelectedTile(null);
    } catch {
      // Ignore malformed drag payload
    }
  };

  const handleTrialKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!candidateRuntime || trialTokens.length === 0) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      if (trialBuffer.length > 0) {
        setTrialBuffer((b) => b.slice(0, -1));
        setTrialStatus('idle');
        setTrialErrorMsg('');
      }
      return;
    }

    const keyPattern = candidateRuntime.usesSemicolon ? /^[a-zA-Z;]$/ : /^[a-zA-Z]$/;
    if (!keyPattern.test(e.key)) return;
    e.preventDefault();

    if (trialStatus === 'done') {
      setTrialIndex(0);
      setTrialBuffer(e.key.toLowerCase());
      setTrialStatus('idle');
      setTrialErrorMsg('');
      return;
    }

    const currentToken = trialTokens[trialIndex];
    if (!currentToken) return;

    const nextBuf = trialBuffer + e.key.toLowerCase();
    if (nextBuf.length === 1) {
      setTrialBuffer(nextBuf);
      setTrialStatus('idle');
      setTrialErrorMsg('');
      return;
    }

    const matched = currentToken.validReadings.some((r) => r.code === nextBuf);
    if (matched) {
      const nextIdx = trialIndex + 1;
      setTrialBuffer('');
      if (nextIdx >= trialTokens.length) {
        setTrialIndex(nextIdx);
        setTrialStatus('done');
        setTrialErrorMsg('');
      } else {
        setTrialIndex(nextIdx);
        setTrialStatus('ok');
        setTrialErrorMsg('');
      }
    } else {
      setTrialBuffer('');
      setTrialStatus('err');
      setTrialErrorMsg(
        `输入了 ${nextBuf.toUpperCase()}，「${currentToken.char}」应敲 ${currentToken.code.toUpperCase()}`
      );
    }
  };

  const canSave = progress.readyToSave && validation.valid && Boolean(validation.scheme);

  const handleSaveClick = () => {
    if (!state.name.trim()) {
      const msg = '请先填写 1–12 字的方案名称';
      setSaveError(msg);
      onToast(msg);
      nameInputRef.current?.focus();
      nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (progress.missingRequired.length > 0) {
      const preview = progress.missingRequired.slice(0, 6).join('、');
      const suffix = progress.missingRequired.length > 6 ? ' 等' : '';
      const msg = `还有 ${progress.missingRequired.length} 个必选方块未放置（${preview}${suffix}）`;
      setSaveError(msg);
      setActiveGroup('all');
      setOnlyUnplaced(true);
      onToast(msg);
      return;
    }
    if (!validation.valid || !validation.scheme) {
      const msg = validation.errors[0] || '当前方案校验未通过，请检查名称或零声母配置';
      setSaveError(msg);
      onToast(msg);
      return;
    }
    setSaveError(null);
    onSaveAndEnable(
      validation.scheme,
      validation.duplicateDetected ? dupStrategy : 'overwrite'
    );
  };

  return (
    <div className="vb-root">
      {/* 1. Meta & Quick Template Bar */}
      <div className="vb-meta-bar">
        <div className="vb-meta-inputs">
          <label className="vb-field">
            <span className="vb-field-label">方案名称 *</span>
            <input
              ref={nameInputRef}
              type="text"
              maxLength={12}
              className="field-input vb-input-name"
              placeholder="1–12 字（如：首右双排）"
              value={state.name}
              onChange={(e) => setState((p) => ({ ...p, name: e.target.value }))}
            />
          </label>
          <label className="vb-field">
            <span className="vb-field-label">作者</span>
            <input
              type="text"
              maxLength={12}
              className="field-input vb-input-author"
              placeholder="可选"
              value={state.author}
              onChange={(e) => setState((p) => ({ ...p, author: e.target.value }))}
            />
          </label>
          <label className="editorial-switch-label vb-semi-switch">
            <span>27键（含 ;）</span>
            <input
              type="checkbox"
              className="editorial-switch-input"
              checked={state.usesSemicolon}
              onChange={(e) =>
                setState((p) => toggleSemicolonKey(p, e.target.checked))
              }
            />
            <span className="editorial-switch-track" aria-hidden="true">
              <span className="editorial-switch-thumb" />
            </span>
          </label>
        </div>

        <div className="vb-template-row">
          <span className="vb-template-label">快捷起步：</span>
          <button
            type="button"
            className="vb-mini-btn"
            onClick={() => {
              setState(createEmptyVisualState());
              setSelectedTile(null);
              onToast('已清空键盘画布，可从下方托盘自由拼装');
            }}
          >
            清空画布
          </button>
          {builtInTemplates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              className="vb-mini-btn"
              onClick={() => {
                setState(schemeToVisualState(tpl, { asTemplate: true }));
                setSelectedTile(null);
                onToast(`已载入「${tpl.name}」为底板，可自由拖拽调整`);
              }}
            >
              {tpl.shortName}底板
            </button>
          ))}
        </div>
      </div>

      {/* 2. Interactive 26/27-Key Keyboard Canvas */}
      <div className="vb-canvas" role="region" aria-label="双拼键位拼装键盘">
        {rows.map((rowKeys, rIdx) => (
          <div
            key={rIdx}
            className={`vb-kb-row ${
              rIdx === 1 && state.usesSemicolon
                ? 'row-2-27'
                : `row-${rIdx + 1}`
            }`}
          >
            {rowKeys.map((k) => {
              const placed = tilesByKey[k] || [];
              const keyCols = collisions.collisionsByKey[k] || [];
              const hasCol = keyCols.length > 0;
              const collisionTooltip = hasCol
                ? `同码冲突：${keyCols
                    .slice(0, 3)
                    .map((c) => `${c.syllables.slice(0, 3).join('/')}→${c.code.toUpperCase()}`)
                    .join('；')}`
                : undefined;

              return (
                <div
                  key={k}
                  role="button"
                  tabIndex={0}
                  title={collisionTooltip}
                  aria-label={`键位 ${k.toUpperCase()}${
                    selectedTile ? `，点击放入 ${selectedTile.label}` : ''
                  }`}
                  className={`vb-key ${dragOverKey === k ? 'drag-over' : ''} ${
                    hasCol ? 'has-collision' : ''
                  } ${selectedTile ? 'awaiting-place' : ''}`}
                  onClick={() => {
                    if (!selectedTile) return;
                    setState((prev) => placeTileOnKey(prev, selectedTile, k));
                    setSelectedTile(null);
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && selectedTile) {
                      e.preventDefault();
                      setState((prev) => placeTileOnKey(prev, selectedTile, k));
                      setSelectedTile(null);
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverKey !== k) setDragOverKey(k);
                  }}
                  onDragLeave={() => {
                    if (dragOverKey === k) setDragOverKey(null);
                  }}
                  onDrop={(e) => handleKeyDrop(e, k)}
                >
                  <div className="vb-key-head">
                    <span className="vb-key-letter">{k.toUpperCase()}</span>
                    {hasCol && (
                      <span className="vb-key-col-dot" title={collisionTooltip}>
                        !
                      </span>
                    )}
                  </div>
                  <div className="vb-key-chips">
                    {placed.map((tile) => {
                      const isSel =
                        selectedTile?.kind === tile.kind &&
                        selectedTile?.value === tile.value;
                      return (
                        <span
                          key={tile.id}
                          draggable
                          onDragStart={(e) => handleTileDragStart(e, tile)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTile(
                              isSel
                                ? null
                                : {
                                    kind: tile.kind,
                                    value: tile.value,
                                    label: tile.label
                                  }
                            );
                          }}
                          className={`vb-placed-chip ${
                            tile.group === 'retroflex'
                              ? 'retroflex'
                              : tile.kind === 'initial'
                                ? 'initial'
                                : 'final'
                          } ${isSel ? 'selected' : ''}`}
                        >
                          <span>{tile.label}</span>
                          <button
                            type="button"
                            className="vb-chip-remove"
                            aria-label={`移除 ${tile.label}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setState((prev) => removeTileFromCanvas(prev, tile));
                              if (isSel) setSelectedTile(null);
                            }}
                          >
                            ×
                          </button>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* 3. Progress, Collision & Zero-Initial Strip */}
      <div className="vb-status-strip">
        <div className="vb-progress-pills">
          <span className="vb-stat-pill">
            翘舌声母 <strong>{progress.placedRetroflex}/{progress.totalRetroflex}</strong>
          </span>
          <span className="vb-stat-pill">
            必选韵母 <strong>{progress.placedRequiredFinals}/{progress.totalRequiredFinals}</strong>
          </span>
          <span className="vb-stat-pill muted">
            b/p/m/f 等单声母默认对应原字母键
          </span>
          {collisions.totalCollisions === 0 ? (
            <span className="vb-col-pill ok">✓ 无重码冲突</span>
          ) : (
            <span
              className="vb-col-pill warn"
              title={collisions.collisions
                .slice(0, 5)
                .map((c) => `${c.syllables.join('/')}→${c.code.toUpperCase()}`)
                .join('；')}
            >
              ⚠ {collisions.totalCollisions} 处同码冲突（
              {collisions.collisions
                .slice(0, 2)
                .map((c) => `${c.syllables.slice(0, 2).join('/')}→${c.code.toUpperCase()}`)
                .join('，')}
              ）
            </span>
          )}
        </div>

        <div className="vb-zero-row">
          <span className="vb-zero-label">零声母规则：</span>
          {(
            [
              { id: 'first_letter', label: '首字母引导' },
              { id: 'fixed_key', label: '固定引导键' },
              { id: 'custom_map', label: '自定义特例' }
            ] as Array<{ id: ZeroInitialMode; label: string }>
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              className={`vb-mini-btn ${state.zeroInitialMode === m.id ? 'active' : ''}`}
              onClick={() => {
                setState((p) => ({ ...p, zeroInitialMode: m.id }));
                if (m.id === 'custom_map') setOverridesExpanded(true);
              }}
            >
              {m.label}
            </button>
          ))}
          {state.zeroInitialMode === 'fixed_key' && (
            <label className="vb-fixed-key-wrap">
              <span>引导键</span>
              <input
                type="text"
                maxLength={1}
                className="field-input vb-fixed-key-input"
                value={state.zeroFixedKey.toUpperCase()}
                onChange={(e) => {
                  const ch = e.target.value.trim().toLowerCase();
                  if (!ch || /^[a-z;]$/.test(ch)) {
                    setState((p) => ({
                      ...p,
                      zeroFixedKey: ch || 'o',
                      usesSemicolon: p.usesSemicolon || ch === ';'
                    }));
                  }
                }}
              />
            </label>
          )}
          <button
            type="button"
            className="vb-mini-btn"
            onClick={() => setOverridesExpanded((v) => !v)}
          >
            {overridesExpanded ? '收起特例' : '特例覆写'}
          </button>
        </div>

        {overridesExpanded && (
          <div className="vb-overrides-grid">
            {ZERO_INITIAL_SYLLABLES.map((sy) => (
              <label key={sy} className="vb-override-item">
                <span>{sy}</span>
                <input
                  type="text"
                  maxLength={2}
                  className="field-input vb-override-input"
                  placeholder="2键"
                  value={(state.zeroOverrides[sy] || '').toUpperCase()}
                  onChange={(e) => {
                    const val = e.target.value.trim().toLowerCase();
                    if (!val || /^[a-z;]{0,2}$/.test(val)) {
                      setState((p) => {
                        const nextOv = { ...p.zeroOverrides };
                        if (!val) delete nextOv[sy];
                        else nextOv[sy] = val;
                        return {
                          ...p,
                          usesSemicolon: p.usesSemicolon || val.includes(';'),
                          zeroOverrides: nextOv
                        };
                      });
                    }
                  }}
                />
              </label>
            ))}
          </div>
        )}
      </div>

      {/* 4. Draggable Pinyin Tile Tray (drop zone to unassign) */}
      <div
        className="vb-tray"
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }}
        onDrop={handleTrayDrop}
      >
        <div className="vb-tray-head">
          <div className="vb-tray-tabs" role="tablist" aria-label="拼音方块分组">
            <button
              type="button"
              role="tab"
              aria-selected={activeGroup === 'all'}
              className={`vb-tray-tab ${activeGroup === 'all' ? 'active' : ''}`}
              onClick={() => setActiveGroup('all')}
            >
              全部 ({ALL_PINYIN_TILES.length})
            </button>
            {TILE_GROUPS.map((g) => (
              <button
                key={g.key}
                type="button"
                role="tab"
                aria-selected={activeGroup === g.key}
                className={`vb-tray-tab ${activeGroup === g.key ? 'active' : ''}`}
                onClick={() => setActiveGroup(g.key)}
              >
                {g.label} ({g.count})
              </button>
            ))}
          </div>

          <label className="vb-unplaced-toggle">
            <input
              type="checkbox"
              checked={onlyUnplaced}
              onChange={(e) => setOnlyUnplaced(e.target.checked)}
            />
            <span>仅看未放置</span>
          </label>
        </div>

        {selectedTile && (
          <div className="vb-selection-hint">
            已选中「<strong>{selectedTile.label}</strong>」— 点击上方键盘键帽，或直接敲键盘对应按键放置（按 Esc 取消）
          </div>
        )}

        <div className="vb-tray-grid">
          {visibleTrayTiles.length === 0 ? (
            <div className="vb-tray-empty">当前分组方块已全部落位 ✓</div>
          ) : (
            visibleTrayTiles.map((tile) => {
              const boundKey =
                tile.kind === 'initial'
                  ? state.initials[tile.value]
                  : state.finals[tile.value];
              const isSelected =
                selectedTile?.kind === tile.kind &&
                selectedTile?.value === tile.value;
              return (
                <button
                  key={tile.id}
                  type="button"
                  draggable
                  onDragStart={(e) => handleTileDragStart(e, tile)}
                  onClick={() =>
                    setSelectedTile(
                      isSelected
                        ? null
                        : {
                            kind: tile.kind,
                            value: tile.value,
                            label: tile.label
                          }
                    )
                  }
                  className={`vb-tray-tile ${
                    tile.group === 'retroflex'
                      ? 'retroflex'
                      : tile.kind === 'initial'
                        ? 'initial'
                        : 'final'
                  } ${boundKey ? 'placed' : ''} ${isSelected ? 'selected' : ''}`}
                >
                  <span>{tile.label}</span>
                  {boundKey && (
                    <span className="vb-tile-bound">{boundKey.toUpperCase()}</span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* 5. Duplicate ID Choice & Pre-Save Live Trial */}
      {validation.duplicateDetected && progress.readyToSave && (
        <div className="custom-dup-choice">
          <span className="custom-dup-label">
            已存在同 ID 方案「{validation.existingName}」：
          </span>
          <label className="custom-dup-radio">
            <input
              type="radio"
              name="vb-dup-strategy"
              checked={dupStrategy === 'overwrite'}
              onChange={() => setDupStrategy('overwrite')}
            />
            <span>覆盖现有方案</span>
          </label>
          <label className="custom-dup-radio">
            <input
              type="radio"
              name="vb-dup-strategy"
              checked={dupStrategy === 'rename'}
              onChange={() => setDupStrategy('rename')}
            />
            <span>另存为新 ID（{validation.suggestedNewId}）</span>
          </label>
        </div>
      )}

      {!progress.readyToSave ? (
        <div className="vb-incomplete-hint">
          {!state.name.trim()
            ? '请填写 1–12 字的方案名称，并将全部 3 个翘舌声母与 33 个必选韵母方块放入键盘。'
            : `还差 ${progress.missingRequired.length} 个必选方块未放置：${progress.missingRequired
                .slice(0, 8)
                .join('、')}${progress.missingRequired.length > 8 ? ' 等' : ''}`}
        </div>
      ) : !validation.valid ? (
        <div className="vb-save-error">
          {validation.errors[0] || '当前方案校验未通过，请检查方案名称或零声母规则'}
        </div>
      ) : candidateRuntime && trialTokens.length > 0 ? (
        <div className="custom-trial-box">
          <div className="custom-trial-head">
            <div>
              <div className="custom-trial-title">
                保存前即时试打验证 · {candidateRuntime.name}
                {candidateRuntime.usesSemicolon ? '（支持 ; 键）' : ''}
              </div>
              <div className="custom-trial-sub">
                点击下方输入框，依次敲击「双、拼、诊」确认编码符合预期
              </div>
            </div>
            <button
              type="button"
              className="btn-mag"
              style={{ height: 28, padding: '0 10px', fontSize: 12 }}
              onClick={() => {
                setTrialIndex(0);
                setTrialBuffer('');
                setTrialStatus('idle');
                setTrialErrorMsg('');
                trialInputRef.current?.focus();
              }}
            >
              重打
            </button>
          </div>

          <div className="custom-trial-chars">
            {trialTokens.map((tk, idx) => {
              const isDone = idx < trialIndex || trialStatus === 'done';
              const isCurrent = idx === trialIndex && trialStatus !== 'done';
              return (
                <div
                  key={`${tk.char}-${idx}`}
                  className={`custom-trial-char ${isDone ? 'done' : ''} ${
                    isCurrent ? 'current' : ''
                  } ${isCurrent && trialStatus === 'err' ? 'error' : ''}`}
                >
                  <div className="custom-trial-py">{tk.tonePinyin}</div>
                  <div className="custom-trial-han">{tk.char}</div>
                  <div className="custom-trial-code">
                    {tk.code.toUpperCase()}
                    {isCurrent && trialBuffer ? ` · ${trialBuffer.toUpperCase()}` : ''}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="custom-trial-input-row">
            <input
              ref={trialInputRef}
              type="text"
              className="field-input custom-trial-input"
              value=""
              placeholder={
                trialStatus === 'done'
                  ? '✓ 试打验证通过，可直接点击「保存并启用」'
                  : `在此敲击第 ${Math.min(trialIndex + 1, trialTokens.length)} 字双拼码...`
              }
              onChange={() => {}}
              onKeyDown={handleTrialKeyDown}
            />
            {trialStatus === 'done' && (
              <span className="custom-trial-ok">✓ 编码验证通过</span>
            )}
            {trialStatus === 'err' && trialErrorMsg && (
              <span className="custom-trial-err">{trialErrorMsg}</span>
            )}
          </div>
        </div>
      ) : null}

      {saveError && <div className="vb-save-error">{saveError}</div>}

      {/* 6. Footer Actions */}
      <div className="vb-footer">
        <button
          type="button"
          className="btn-mag"
          onClick={() => onExportToJsonTab(candidateJson)}
        >
          查看 / 复制 JSON
        </button>
        <div className="vb-footer-right">
          <button type="button" className="btn-mag" onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className={`btn-mag primary ${!canSave ? 'is-muted' : ''}`}
            aria-disabled={!canSave}
            onClick={handleSaveClick}
          >
            保存并启用
          </button>
        </div>
      </div>
    </div>
  );
};
