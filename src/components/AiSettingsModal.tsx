import React, { useState } from 'react';
import { parsePastedAiText } from '../core/ai/pasteParser';
import { buildWeaknessPrompt } from '../core/ai/promptBuilder';
import type { ByokConfig, ByokProvider } from '../core/ai/types';
import type { UserArchive } from '../core/memory/types';
import type { ShuangpinScheme } from '../core/schemes/types';

interface AiSettingsModalProps {
  open: boolean;
  initialTab?: 'byok' | 'bridge';
  unavailableNotice?: string | null;
  byokConfig: ByokConfig;
  archive: UserArchive;
  scheme: ShuangpinScheme;
  onClose: () => void;
  onSaveByok: (cfg: ByokConfig) => void;
  onLoadCustomText: (text: string) => void;
  onRunTargetedAfterSave: () => void;
  onToast: (msg: string) => void;
}

export const AiSettingsModal: React.FC<AiSettingsModalProps> = ({
  open,
  initialTab = 'byok',
  unavailableNotice,
  byokConfig,
  archive,
  scheme,
  onClose,
  onSaveByok,
  onLoadCustomText,
  onRunTargetedAfterSave,
  onToast
}) => {
  const [draft, setDraft] = useState<ByokConfig>(byokConfig);
  const [customText, setCustomText] = useState('');
  const [activeTab, setActiveTab] = useState<'byok' | 'bridge'>(initialTab);

  if (!open) return null;

  const handleCopyPrompt = () => {
    const prompt = buildWeaknessPrompt(archive, scheme);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(prompt).catch(() => {});
    } else {
      const ta = document.createElement('textarea');
      ta.value = prompt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // Ignore
      }
      document.body.removeChild(ta);
    }
    onToast('已复制 9 维弱点诊断 Prompt，可直接粘贴给豆包 / DeepSeek / Kimi');
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="靶向特训高级设置与免 Key 桥接"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel narrow">
        <div className="modal-head">
          <div className="modal-title">靶向特训 · 高级配置与免 Key 桥接</div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        <div className="modal-body">
          {unavailableNotice && (
            <div className="sync-preview-notice" style={{ borderColor: 'var(--vermilion)', color: 'var(--ink-primary)' }}>
                  <strong>{unavailableNotice}</strong> — 你可以在下方：① 填入自己的 API Key 无限畅练；或 ② 复制「9 维弱点 Prompt」去豆包 / DeepSeek / Kimi 生成短文后粘回开练。
            </div>
          )}

          <div className="class-tabs">
            <button
              type="button"
              className={`class-tab ${activeTab === 'byok' ? 'active' : ''}`}
              onClick={() => setActiveTab('byok')}
            >
              自带 API Key (BYOK)
            </button>
            <button
              type="button"
              className={`class-tab ${activeTab === 'bridge' ? 'active' : ''}`}
              onClick={() => setActiveTab('bridge')}
            >
              免 Key 复制弱点 Prompt
            </button>
          </div>

          {activeTab === 'byok' && (
            <>
              <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                填写自己的 API Key 后，点击「✨ 靶向特训」将优先直连你的接口（无次数限制）。Key 仅保存在当前浏览器本地，绝不上传云端。
              </div>

              <div>
                <label className="field-label">模型接口类型</label>
                <select
                  className="field-input"
                  value={draft.provider}
                  onChange={(e) => {
                    const provider = e.target.value as ByokProvider;
                    setDraft((d) => ({
                      ...d,
                      provider,
                      model:
                        provider === 'gemini'
                          ? 'gemini-2.5-flash'
                          : 'deepseek-chat'
                    }));
                  }}
                >
                  <option value="gemini">Google Gemini API</option>
                  <option value="openai">OpenAI 兼容 (DeepSeek / Kimi / 硅基流动等)</option>
                </select>
              </div>

              {draft.provider === 'openai' && (
                <div>
                  <label className="field-label">Base URL</label>
                  <input
                    type="text"
                    className="field-input"
                    value={draft.baseUrl}
                    onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                    placeholder="https://api.deepseek.com/v1"
                  />
                </div>
              )}

              <div>
                <label className="field-label">模型名称</label>
                <input
                  type="text"
                  className="field-input"
                  value={draft.model}
                  onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                  placeholder={draft.provider === 'gemini' ? 'gemini-2.5-flash' : 'deepseek-chat'}
                />
              </div>

              <div>
                <label className="field-label">API Key（留空则自动使用免费体验或离线组题）</label>
                <input
                  type="password"
                  className="field-input"
                  value={draft.apiKey}
                  onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                  placeholder="粘贴你的 API Key..."
                />
              </div>

              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn-mag"
                  onClick={() => {
                    onSaveByok(draft);
                    onClose();
                    onToast('BYOK 配置已保存至本地');
                  }}
                >
                  仅保存配置
                </button>
                <button
                  type="button"
                  className="btn-mag primary"
                  onClick={() => {
                    onSaveByok(draft);
                    onClose();
                    onRunTargetedAfterSave();
                  }}
                >
                  保存并立即生成特训
                </button>
              </div>
            </>
          )}

          {activeTab === 'bridge' && (
            <>
              <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                无需任何 API Key：一键复制你的 9 维病根诊断 Prompt 发给任意网页 AI，将它生成的中文短文粘贴在下方即可开练（编码由本地引擎 100% 确定性计算）。
              </div>
              <div>
                <button type="button" className="btn-mag" onClick={handleCopyPrompt}>
                  复制我的 9 维弱点诊断 Prompt
                </button>
              </div>
              <textarea
                className="field-textarea"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="在此粘贴任意 20~150 字的中文短文，点击下方按钮立即转化为双拼特训关卡..."
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn-mag primary"
                  onClick={() => {
                    const parsed = parsePastedAiText(customText);
                    if (!parsed.ok) {
                      onToast(parsed.error);
                      return;
                    }
                    onLoadCustomText(parsed.text);
                    setCustomText('');
                    onClose();
                  }}
                >
                  将短文载入打字区
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
