import React, { useRef, useState } from 'react';
import { toBlob, toPng } from 'html-to-image';
import type { CheckupSnapshot } from '../core/export/checkupSnapshot';
import { ModalCloseButton } from './ModalCloseButton';
import { ReportPosterCard } from './ReportPosterCard';

interface ReportCardModalProps {
  open: boolean;
  snapshot: CheckupSnapshot;
  canSwitchScope?: boolean;
  onChangeScope?: (scope: 'round' | 'archive') => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const POSTER_LOGICAL_WIDTH = 540;
const POSTER_LOGICAL_HEIGHT = 960;
const POSTER_PIXEL_RATIO = 2;

async function waitForPosterRenderReady(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness rejection
    }
  }
  await new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => resolve());
    });
  });
}

export const ReportCardModal: React.FC<ReportCardModalProps> = ({
  open,
  snapshot,
  canSwitchScope = false,
  onChangeScope,
  onClose,
  onToast
}) => {
  const [exporting, setExporting] = useState(false);
  const exportRef = useRef<HTMLDivElement | null>(null);

  if (!open) return null;

  const getExportOptions = () => ({
    pixelRatio: POSTER_PIXEL_RATIO,
    width: POSTER_LOGICAL_WIDTH,
    height: POSTER_LOGICAL_HEIGHT,
    backgroundColor: '#FFFDF7',
    cacheBust: true
  });

  const handleDownload = async () => {
    if (!exportRef.current || exporting) return;
    setExporting(true);
    try {
      await waitForPosterRenderReady();
      const opts = getExportOptions();
      const dataUrl = await toPng(exportRef.current, opts);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `shuangpin-pulse-${snapshot.scope}-${snapshot.schemeId}-${snapshot.dateStr.replace(/\./g, '')}.png`;
      a.click();
      onToast(
        `高清 9:16 分享海报已保存 (${POSTER_LOGICAL_WIDTH * POSTER_PIXEL_RATIO}×${POSTER_LOGICAL_HEIGHT * POSTER_PIXEL_RATIO})`
      );
    } catch {
      onToast('生成海报失败，请重试');
    } finally {
      setExporting(false);
    }
  };

  const handleCopyImage = async () => {
    if (!exportRef.current || exporting) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard?.write ||
      typeof ClipboardItem === 'undefined'
    ) {
      onToast('当前浏览器不支持直接复制图片，请点击「保存高清 PNG」');
      return;
    }

    setExporting(true);
    try {
      await waitForPosterRenderReady();
      const opts = getExportOptions();
      const blob = await toBlob(exportRef.current, opts);
      if (!blob) throw new Error('生成图片失败');
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
      ]);
      onToast('双拼诊所分享海报已复制到剪贴板！');
    } catch {
      onToast('复制图片被浏览器限制，请点击「保存高清 PNG」');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="双拼诊所分享海报预览"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel clinic-poster-modal">
        <div className="modal-head">
          <div className="modal-title-group">
            <div className="modal-title">双拼诊所 · 9:16 分享海报</div>
            <span className="session-meta-sub tabular-nums">
              1080×1920 高清导出 · 与{snapshot.scope === 'round' ? '本轮体检' : '累计档案'}数据实时同步
            </span>
          </div>
          <div className="clinic-poster-head-actions">
            {canSwitchScope && onChangeScope && (
              <div className="clinic-scope-switch" role="group" aria-label="切换数据视图">
                <button
                  type="button"
                  className={`clinic-scope-btn ${snapshot.scope === 'round' ? 'active' : ''}`}
                  onClick={() => onChangeScope('round')}
                >
                  本轮练习
                </button>
                <button
                  type="button"
                  className={`clinic-scope-btn ${snapshot.scope === 'archive' ? 'active' : ''}`}
                  onClick={() => onChangeScope('archive')}
                >
                  累计档案
                </button>
              </div>
            )}
            <ModalCloseButton onClick={onClose} />
          </div>
        </div>

        <div className="modal-body" style={{ padding: 0 }}>
          <div className="clinic-poster-stage">
            <div className="clinic-poster-preview-frame">
              <div className="clinic-poster-preview-scale">
                <ReportPosterCard snapshot={snapshot} />
              </div>
            </div>
          </div>
        </div>

        {/* 屏幕外固定 540×960 原始尺寸节点，保障字体与 2× PNG 导出清晰度 */}
        <div className="clinic-poster-offscreen" aria-hidden="true">
          <ReportPosterCard ref={exportRef} snapshot={snapshot} />
        </div>

        <div className="modal-foot">
          <button
            type="button"
            className="btn-mag"
            disabled={exporting}
            onClick={() => void handleCopyImage()}
          >
            复制图片
          </button>
          <button
            type="button"
            className="btn-mag primary"
            disabled={exporting}
            onClick={() => void handleDownload()}
          >
            {exporting ? '生成中...' : '保存高清 PNG'}
          </button>
        </div>
      </div>
    </div>
  );
};
