import React, { useEffect, useMemo, useRef, useState } from 'react';
import { parseTextToTokens, type HanToken } from '../core/pinyin/encoder';
import {
  customSchemeToRuntime,
  exportCustomSchemeJson,
  STANDARD_CUSTOM_SCHEME_TEMPLATE_JSON,
  upsertCustomScheme,
  validateCustomSchemeJson,
  type CustomShuangpinScheme
} from '../core/schemes/customSchemes';
import type { SchemeId } from '../core/schemes/types';
import { ModalCloseButton } from './ModalCloseButton';
import { VisualSchemeBuilder } from './VisualSchemeBuilder';

interface CustomSchemeModalProps {
  open: boolean;
  activeSchemeId: SchemeId;
  customSchemes: CustomShuangpinScheme[];
  isCloudSignedIn?: boolean;
  syncing?: boolean;
  onOpenSync?: () => void;
  onSaveAndEnable: (
    saved: CustomShuangpinScheme,
    nextList: CustomShuangpinScheme[]
  ) => void;
  onSelectScheme: (id: SchemeId) => void;
  onDeleteScheme: (id: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const TRIAL_TEXT = '双拼诊';

export const CustomSchemeModal: React.FC<CustomSchemeModalProps> = ({
  open,
  activeSchemeId,
  customSchemes,
  isCloudSignedIn = false,
  syncing = false,
  onOpenSync,
  onSaveAndEnable,
  onSelectScheme,
  onDeleteScheme,
  onClose,
  onToast
}) => {
  const [tab, setTab] = useState<'visual' | 'import' | 'manage'>('visual');
  const [editingScheme, setEditingScheme] = useState<CustomShuangpinScheme | null>(
    null
  );
  const [jsonText, setJsonText] = useState('');
  const [dupStrategy, setDupStrategy] = useState<'overwrite' | 'rename'>('overwrite');
  const [trialIndex, setTrialIndex] = useState(0);
  const [trialBuffer, setTrialBuffer] = useState('');
  const [trialStatus, setTrialStatus] = useState<'idle' | 'ok' | 'err' | 'done'>('idle');
  const [trialErrorMsg, setTrialErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const trialInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setEditingScheme(null);
    setTab('visual');
  }, [open]);

  const validation = useMemo(
    () => validateCustomSchemeJson(jsonText, customSchemes),
    [jsonText, customSchemes]
  );

  const candidateRuntime = useMemo(
    () => (validation.valid && validation.scheme ? customSchemeToRuntime(validation.scheme) : null),
    [validation]
  );

  const trialTokens = useMemo<HanToken[]>(() => {
    if (!candidateRuntime) return [];
    return parseTextToTokens(TRIAL_TEXT, candidateRuntime).filter(
      (t): t is HanToken => t.isHan
    );
  }, [candidateRuntime]);

  // Reset trial when candidate scheme changes
  useEffect(() => {
    setTrialIndex(0);
    setTrialBuffer('');
    setTrialStatus('idle');
    setTrialErrorMsg('');
  }, [jsonText]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const content = await file.text();
      setJsonText(content);
      setTab('import');
    } catch {
      onToast('读取 JSON 文件失败');
    }
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(STANDARD_CUSTOM_SCHEME_TEMPLATE_JSON);
      onToast('已复制标准自定义方案模板 JSON');
    } catch {
      setJsonText(STANDARD_CUSTOM_SCHEME_TEMPLATE_JSON);
      onToast('已载入标准模板到编辑区');
    }
  };

  const handleExport = (scheme: CustomShuangpinScheme) => {
    const json = exportCustomSchemeJson(scheme);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scheme.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onToast(`已导出「${scheme.name}」配置 JSON`);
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
    if (!keyPattern.test(e.key)) {
      return;
    }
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

  const handleSave = () => {
    if (!validation.valid || !validation.scheme) {
      onToast(validation.errors[0] || '请先粘贴并通过 4 项 JSON 校验');
      return;
    }
    const { nextList, saved } = upsertCustomScheme(
      customSchemes,
      validation.scheme,
      validation.duplicateDetected ? dupStrategy : 'overwrite'
    );
    onSaveAndEnable(saved, nextList);
  };

  const gateList: Array<{ key: string; title: string; gate: { passed: boolean; message: string } }> = [
    { key: 'format', title: '1. 格式与名称', gate: validation.gates.format },
    { key: 'completeness', title: '2. 键位完整性', gate: validation.gates.completeness },
    { key: 'keyLegality', title: '3. 按键合法性', gate: validation.gates.keyLegality },
    { key: 'duplicateId', title: '4. 方案 ID 校验', gate: validation.gates.duplicateId }
  ];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="自定义双拼方案"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel wide custom-scheme-modal">
        <div className="modal-head">
          <div>
            <div className="board-issue-eyebrow">CUSTOM SCHEME REGISTRY</div>
            <div className="modal-title">自定义双拼方案</div>
          </div>
          <ModalCloseButton onClick={onClose} />
        </div>

        <div className="modal-body">
          <div className="custom-cloud-strip">
            {isCloudSignedIn ? (
              <span className="custom-cloud-status synced">
                {syncing ? '☁ 正在与云端同步自定义方案...' : '☁ 已开启云端保存（新增、修改与删除将自动同步至账号）'}
              </span>
            ) : (
              <>
                <span className="custom-cloud-status">
                  当前仅存本机 · 登录后可跨设备云端保存自定义方案
                </span>
                {onOpenSync && (
                  <button
                    type="button"
                    className="link-subtle"
                    onClick={onOpenSync}
                  >
                    登录同步
                  </button>
                )}
              </>
            )}
          </div>

          <div className="custom-scheme-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'visual'}
              className={`custom-scheme-tab ${tab === 'visual' ? 'active' : ''}`}
              onClick={() => setTab('visual')}
            >
              可视化拼装
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'import'}
              className={`custom-scheme-tab ${tab === 'import' ? 'active' : ''}`}
              onClick={() => setTab('import')}
            >
              JSON 导入
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'manage'}
              className={`custom-scheme-tab ${tab === 'manage' ? 'active' : ''}`}
              onClick={() => setTab('manage')}
            >
              已保存方案 ({customSchemes.length})
            </button>
          </div>

          {tab === 'visual' ? (
            <VisualSchemeBuilder
              initialScheme={editingScheme}
              existingSchemes={customSchemes}
              onSaveAndEnable={(scheme, strategy) => {
                const { nextList, saved } = upsertCustomScheme(
                  customSchemes,
                  scheme,
                  strategy
                );
                onSaveAndEnable(saved, nextList);
              }}
              onExportToJsonTab={(generatedJson) => {
                setJsonText(generatedJson);
                setTab('import');
                onToast('已将当前拼装键位转为标准 JSON');
              }}
              onCancel={onClose}
              onToast={onToast}
            />
          ) : tab === 'import' ? (
            <>
              <div className="custom-scheme-toolbar">
                <div className="custom-scheme-toolbar-actions">
                  <button
                    type="button"
                    className="btn-mag"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    上传 .json 文件
                  </button>
                  <button
                    type="button"
                    className="btn-mag"
                    onClick={() => void handleCopyTemplate()}
                  >
                    复制标准模板 JSON
                  </button>
                  <button
                    type="button"
                    className="btn-mag"
                    onClick={() => setJsonText(STANDARD_CUSTOM_SCHEME_TEMPLATE_JSON)}
                  >
                    载入模板示例
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  style={{ display: 'none' }}
                  onChange={(e) => void handleFileChange(e)}
                />
              </div>

              <textarea
                className="custom-scheme-textarea"
                spellCheck={false}
                placeholder="在此粘贴自定义双拼方案 JSON（支持 version: 1 协议，含 a-z 与 ; 键位映射）..."
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
              />

              {jsonText.trim().length > 0 && (
                <div className="custom-scheme-gates" aria-live="polite">
                  {gateList.map((item) => (
                    <div
                      key={item.key}
                      className={`custom-gate-row ${item.gate.passed ? 'passed' : 'failed'}`}
                    >
                      <span className="custom-gate-badge">
                        {item.gate.passed ? '✓' : '✕'}
                      </span>
                      <div className="custom-gate-body">
                        <div className="custom-gate-title">{item.title}</div>
                        <div className="custom-gate-msg">{item.gate.message}</div>
                      </div>
                    </div>
                  ))}

                  {validation.duplicateDetected && (
                    <div className="custom-dup-choice">
                      <span className="custom-dup-label">
                        ID 冲突处理（已存在「{validation.existingName}」）：
                      </span>
                      <label className="custom-dup-radio">
                        <input
                          type="radio"
                          name="dup-strategy"
                          checked={dupStrategy === 'overwrite'}
                          onChange={() => setDupStrategy('overwrite')}
                        />
                        <span>覆盖现有方案</span>
                      </label>
                      <label className="custom-dup-radio">
                        <input
                          type="radio"
                          name="dup-strategy"
                          checked={dupStrategy === 'rename'}
                          onChange={() => setDupStrategy('rename')}
                        />
                        <span>自动生成新 ID（{validation.suggestedNewId}）</span>
                      </label>
                    </div>
                  )}
                </div>
              )}

              {validation.valid && candidateRuntime && trialTokens.length > 0 && (
                <div className="custom-trial-box">
                  <div className="custom-trial-head">
                    <div>
                      <div className="custom-trial-title">
                        保存前即时试打验证 · {candidateRuntime.name}
                        {candidateRuntime.usesSemicolon ? '（支持 ; 键）' : ''}
                      </div>
                      <div className="custom-trial-sub">
                        点击下方输入框，依次敲击「双、拼、诊」确认双拼编码符合预期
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
                          className={`custom-trial-char ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''} ${
                            isCurrent && trialStatus === 'err' ? 'error' : ''
                          }`}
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
              )}
            </>
          ) : (
            <div className="custom-manage-list">
              {customSchemes.length === 0 ? (
                <div className="custom-manage-empty">
                  <div>尚未导入自定义方案</div>
                  <button
                    type="button"
                    className="btn-mag primary"
                    onClick={() => setTab('import')}
                  >
                    去导入第一个自定义方案
                  </button>
                </div>
              ) : (
                customSchemes.map((item) => {
                  const runtime = customSchemeToRuntime(item);
                  const isActive = item.id === activeSchemeId;
                  return (
                    <div
                      key={item.id}
                      className={`custom-manage-card ${isActive ? 'active' : ''}`}
                    >
                      <div className="custom-manage-info">
                        <div className="custom-manage-title-row">
                          <span className="custom-manage-name">{item.name}</span>
                          {isActive && <span className="custom-manage-badge active">当前使用</span>}
                          <span className="custom-manage-badge">
                            {runtime.usesSemicolon ? '27键(含;)' : '26键'}
                          </span>
                          {item.author && (
                            <span className="custom-manage-author">by {item.author}</span>
                          )}
                        </div>
                        <div className="custom-manage-meta">
                          <span>ID: {item.id}</span>
                          <span>·</span>
                          <span>{runtime.previewBadges[0]}</span>
                          <span>·</span>
                          <span>{runtime.previewBadges[1]}</span>
                        </div>
                      </div>
                      <div className="custom-manage-actions">
                        {!isActive && (
                          <button
                            type="button"
                            className="btn-mag primary"
                            onClick={() => {
                              onSelectScheme(item.id as SchemeId);
                              onClose();
                            }}
                          >
                            启用
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-mag"
                          onClick={() => {
                            setEditingScheme(item);
                            setTab('visual');
                          }}
                        >
                          可视化编辑
                        </button>
                        <button
                          type="button"
                          className="btn-mag"
                          onClick={() => handleExport(item)}
                        >
                          导出 JSON
                        </button>
                        <button
                          type="button"
                          className="btn-mag"
                          onClick={() => onDeleteScheme(item.id)}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {tab !== 'visual' && (
          <div className="modal-foot">
            <button type="button" className="btn-mag" onClick={onClose}>
              取消
            </button>
            {tab === 'import' && (
              <button
                type="button"
                className={`btn-mag primary ${!validation.valid ? 'is-muted' : ''}`}
                aria-disabled={!validation.valid}
                onClick={handleSave}
              >
                保存并启用
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
