import React from 'react';

interface ModalCloseButtonProps {
  onClick: () => void;
  className?: string;
  ariaLabel?: string;
}

export const ModalCloseButton: React.FC<ModalCloseButtonProps> = ({
  onClick,
  className = 'modal-close',
  ariaLabel = '关闭'
}) => (
  <button
    type="button"
    className={className}
    onClick={onClick}
    aria-label={ariaLabel}
  >
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3.5 3.5l9 9M12.5 3.5l-9 9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  </button>
);
