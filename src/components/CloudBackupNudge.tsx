import React from 'react';
import type { UserArchive } from '../core/memory/types';

interface CloudBackupNudgeProps {
  isSignedIn: boolean;
  archive: UserArchive;
  onOpenSync: () => void;
}

export const CloudBackupNudge: React.FC<CloudBackupNudgeProps> = ({
  isSignedIn,
  archive,
  onOpenSync
}) => {
  if (isSignedIn) return null;

  const sessionCount = archive.sessionLogs.length;
  const wrongCharCount = Object.values(archive.charMemory).filter(
    (m) => m.err >= 1
  ).length;

  if (sessionCount < 1 && wrongCharCount < 5) {
    return null;
  }

  return (
    <div className="cloud-backup-nudge">
      <span className="cloud-backup-text tabular-nums">
        已记录 {sessionCount} 轮诊断与 {wrongCharCount} 个高频错字（当前仅存于本机浏览器，清理缓存将丢失）
      </span>
      <button
        type="button"
        className="cloud-backup-action"
        onClick={onOpenSync}
      >
        登录云端备份
      </button>
    </div>
  );
};
