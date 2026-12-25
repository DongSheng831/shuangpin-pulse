import React from 'react';
import { ModalCloseButton } from './ModalCloseButton';

interface DonateModalProps {
  open: boolean;
  onClose: () => void;
}

export const DonateModal: React.FC<DonateModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="赞赏支持"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel donate-modal-panel">
        <div className="modal-head">
          <div className="modal-title">赞赏支持</div>
          <ModalCloseButton onClick={onClose} />
        </div>

        <div className="modal-body donate-body">
          <p className="donate-desc">
            双拼诊所免费开放、无广告且本地优先。如果它帮到了你，欢迎请双拼诊所喝杯咖啡。
          </p>

          <div className="donate-qr-frame">
            <img
              src="/wechat-donate.jpg"
              alt="微信赞赏码"
              className="donate-qr-img"
            />
          </div>

          <div className="donate-qr-hint">微信扫一扫赞赏</div>
        </div>
      </div>
    </div>
  );
};
