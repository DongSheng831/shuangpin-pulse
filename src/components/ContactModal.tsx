import React from 'react';
import { CONTACT_INFO } from '../core/contact';

interface ContactModalProps {
  open: boolean;
  onClose: () => void;
  onToast: (msg: string) => void;
}

function copyText(value: string, label: string, onToast: (msg: string) => void): void {
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = value;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      onToast(`已复制${label}：${value}`);
    } catch {
      onToast(`复制失败，请手动复制${label}：${value}`);
    }
    document.body.removeChild(ta);
  };

  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(value)
      .then(() => onToast(`已复制${label}：${value}`))
      .catch(fallback);
    return;
  }
  fallback();
}

export const ContactModal: React.FC<ContactModalProps> = ({
  open,
  onClose,
  onToast
}) => {
  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="联系与故障反馈"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel donate-modal-panel">
        <div className="modal-head">
          <div className="modal-title">联系与故障反馈</div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="关闭"
          >
            ✕
          </button>
        </div>

        <div className="modal-body donate-body">
          <p className="donate-desc">
            若遇到页面故障、打字异常或有改进建议，欢迎通过以下任一方式联系。
          </p>

          <div className="contact-qr-frame">
            <img
              src={CONTACT_INFO.qqQrPath}
              alt={`QQ 联系二维码（${CONTACT_INFO.qq}）`}
              width={180}
              height={320}
              loading="eager"
              decoding="async"
              className="contact-qr-img"
            />
          </div>
          <div className="donate-qr-hint">QQ 扫一扫加好友</div>

          <div className="contact-list">
            <div className="contact-row">
              <span className="contact-label">QQ</span>
              <span className="contact-value">{CONTACT_INFO.qq}</span>
              <button
                type="button"
                className="contact-action"
                onClick={() => copyText(CONTACT_INFO.qq, 'QQ 号', onToast)}
              >
                复制
              </button>
            </div>
            <div className="contact-row">
              <span className="contact-label">邮箱</span>
              <a
                href={`mailto:${CONTACT_INFO.email}`}
                className="contact-value contact-link"
              >
                {CONTACT_INFO.email}
              </a>
              <button
                type="button"
                className="contact-action"
                onClick={() => copyText(CONTACT_INFO.email, '邮箱', onToast)}
              >
                复制
              </button>
            </div>
            <div className="contact-row">
              <span className="contact-label">Issues</span>
              <a
                href={CONTACT_INFO.githubIssuesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="contact-value contact-link"
              >
                GitHub Issues ↗
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
