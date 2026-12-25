import React, { useState } from 'react';

interface MistakeModalProps {
  open: boolean;
  customMistakes: string[];
  onClose: () => void;
  onAddMistakes: (words: string[]) => void;
  onRemoveMistake: (idx: number) => void;
}

export const MistakeModal: React.FC<MistakeModalProps> = ({
  open,
  customMistakes,
  onClose,
  onAddMistakes,
  onRemoveMistake
}) => {
  const [input, setInput] = useState('');

  if (!open) return null;

  const handleAdd = () => {
    const parts = input
      .split(/[\s,，、;；]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    onAddMistakes(parts);
    setInput('');
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="现实错词投喂箱"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel narrow">
        <div className="modal-head">
          <div className="modal-title">现实错词投喂箱</div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="关闭"
          >
            ✕
          </button>
        </div>

        <div className="modal-body">
          <p className="modal-lead-text">
            平时微信聊天、写文档时经常打错哪个词？随手丢进来，点击「✨ 靶向特训」时会自动编进短文帮你反复攻克。
          </p>

          <div className="mistake-input-row">
            <input
              type="text"
              className="field-input"
              placeholder="输入易错词，如：清静、认真、情况（逗号或空格分隔）"
              aria-label="输入易错词"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd();
                }
              }}
            />
            <button
              type="button"
              className="btn-mag primary"
              style={{ whiteSpace: 'nowrap' }}
              onClick={handleAdd}
            >
              添加
            </button>
          </div>

          <div>
            <div className="field-label tabular-nums">
              当前错词池（{customMistakes.length}）
            </div>
            <div className="chip-wrap">
              {customMistakes.length > 0 ? (
                customMistakes.map((w, idx) => (
                  <span key={`${w}-${idx}`} className="word-chip">
                    <span className="word-chip-text">{w}</span>
                    <button
                      type="button"
                      className="chip-remove-btn"
                      onClick={() => onRemoveMistake(idx)}
                      aria-label={`移除 ${w}`}
                    >
                      ✕
                    </button>
                  </span>
                ))
              ) : (
                <span className="modal-empty-note">暂无自定义错词</span>
              )}
            </div>
          </div>
        </div>

        <div className="modal-foot">
          <button type="button" className="btn-mag primary" onClick={onClose}>
            完成
          </button>
        </div>
      </div>
    </div>
  );
};
