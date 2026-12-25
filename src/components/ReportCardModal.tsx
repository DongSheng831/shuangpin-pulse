import React, { useRef, useState } from 'react';
import { toBlob, toPng } from 'html-to-image';
import type { PosterTheme } from '../core/export/diagnosticPersona';
import { getTodayStr } from '../core/memory/db';
import type { UserArchive } from '../core/memory/types';
import type { ShuangpinScheme } from '../core/schemes/types';
import { ReportPosterCard } from './ReportPosterCard';

interface ReportCardModalProps {
  open: boolean;
  archive: UserArchive;
  scheme: ShuangpinScheme;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const EXPORT_OPTIONS = {
  pixelRatio: 2,
  width: 540,
  height: 810,
  cacheBust: true
};

export const ReportCardModal: React.FC<ReportCardModalProps> = ({
  open,
  archive,
  scheme,
  onClose,
  onToast
}) => {
  const [posterTheme, setPosterTheme] = useState<PosterTheme>('orange');
  const [exporting, setExporting] = useState(false);
  const posterRef = useRef<HTMLDivElement | null>(null);

  if (!open) return null;

  const handleDownload = async () => {
    if (!posterRef.current || exporting) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(posterRef.current, EXPORT_OPTIONS);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `shuangpin-pulse-poster-${scheme.id}-${posterTheme}-${getTodayStr()}.png`;
      a.click();
      onToast('高清 2:3 潮刊体检海报已保存 (1080×1620)');
    } catch {
      onToast('生成图片失败，请重试');
    } finally {
      setExporting(false);
    }
  };

  const handleCopyImage = async () => {
    if (!posterRef.current || exporting) return;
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
      const blob = await toBlob(posterRef.current, EXPORT_OPTIONS);
      if (!blob) throw new Error('生成图片失败');
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
      ]);
      onToast('潮刊体检海报已复制到剪贴板，可直接粘贴分享！');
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
      aria-label="双拼体检潮刊海报预览"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel" style={{ maxWidth: 640 }}>
        <div className="modal-head">
          <div className="modal-title">双拼体检刊 · 2:3 潮刊海报预览</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="poster-theme-switch" role="group" aria-label="海报配色切换">
              <button
                type="button"
                className={`poster-theme-opt ${posterTheme === 'orange' ? 'active' : ''}`}
                onClick={() => setPosterTheme('orange')}
              >
                元气橘刊
              </button>
              <button
                type="button"
                className={`poster-theme-opt ${posterTheme === 'ink' ? 'active' : ''}`}
                onClick={() => setPosterTheme('ink')}
              >
                朱墨潮刊
              </button>
            </div>
            <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
              ✕
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ padding: 0 }}>
          <div className="poster-stage-scroll">
            <div className="pop-preview-scale">
              <ReportPosterCard
                ref={posterRef}
                archive={archive}
                scheme={scheme}
                posterTheme={posterTheme}
              />
            </div>
          </div>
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
