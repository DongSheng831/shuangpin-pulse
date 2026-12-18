import React from 'react';
import type { CampCategory } from '../core/corpus/presets';
import {
  computeDecayedWeight,
  DIAG_CATEGORY_GROUPS,
  getDimensionMeta,
  MOTOR_DIMS,
  PHONETIC_DIMS
} from '../core/diagnosis/diagnoser';
import { groupCharsByPhoneticFamily } from '../core/diagnosis/phoneticFamilies';
import { getCombinedDiagStats } from '../core/memory/db';
import type { UserArchive } from '../core/memory/types';
import type { ShuangpinScheme } from '../core/schemes/types';
import { CloudBackupNudge } from './CloudBackupNudge';

interface ProfileModalProps {
  open: boolean;
  archive: UserArchive;
  scheme: ShuangpinScheme;
  isSignedIn: boolean;
  onClose: () => void;
  onJumpCamp: (cat: CampCategory) => void;
  onResetProfile: () => void;
  onGoAi: () => void;
  onExportImage: () => void;
  onOpenSync: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  archive,
  scheme,
  isSignedIn,
  onClose,
  onJumpCamp,
  onResetProfile,
  onGoAi,
  onExportImage,
  onOpenSync
}) => {
  if (!open) return null;

  const combined = getCombinedDiagStats(archive, scheme.id);
  const meta = getDimensionMeta(scheme);

  const pCount = PHONETIC_DIMS.reduce((s, k) => s + (combined[k]?.count || 0), 0);
  const mCount = MOTOR_DIMS.reduce((s, k) => s + (combined[k]?.count || 0), 0);
  const total = pCount + mCount;
  const pPct = total > 0 ? Math.round((pCount / total) * 100) : 50;
  const mPct = total > 0 ? 100 - pPct : 50;

  let verdict =
    '数据收集中，先在主界面打完 1~2 篇综合摸底短文，即可精准定位病根。';
  if (total > 0) {
    if (pPct >= 60) {
      verdict = `你的主要问题集中在【语音基础混淆（占 ${pPct}%）】——不是手慢，而是大脑对前后鼻音/平翘舌的音素边界还模糊。建议先听「发音课堂」，再刷对应专项营。`;
    } else if (mPct >= 60) {
      verdict = `你的拼音基础其实不错！主要失误来自【${scheme.name}键位映射或手指误触（占 ${mPct}%）】。多刷「方案盲区」强化肌肉记忆即可迅速提速。`;
    } else {
      verdict = `语音混淆（${pPct}%）与键位手误（${mPct}%）大致各占一半，建议直接点击「✨ 靶向特训」混合攻克。`;
    }
  }

  const wrongChars = Object.entries(archive.charMemory)
    .filter(([, m]) => m.err >= 1)
    .map(([ch]) => ch);
  const groupedFamilies = groupCharsByPhoneticFamily(wrongChars).slice(0, 4);

  const renderCards = (keys: Array<keyof typeof combined>) =>
    keys.map((k) => {
      const info = meta[k];
      const st = combined[k] || { count: 0, examples: [] };
      const activeWeight = computeDecayedWeight(st);
      return (
        <div key={k} className="diag-card">
          <div className="diag-card-top">
            <span className="diag-card-name">{info.name}</span>
            <span className="diag-count tabular-nums">
              {st.count} 次{st.count > 0 ? ` · 活跃 ${activeWeight.toFixed(1)}` : ''}
            </span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{info.desc}</div>
          <div className="diag-examples">
            {st.examples.length
              ? `近期错例：${st.examples.slice(0, 4).join(' · ')}`
              : '暂无错误记录'}
          </div>
          <div className="diag-card-foot">
            <span>{info.group === 'phonetic' ? '语音基础维度（跨方案共享）' : `${scheme.name}操作维度`}</span>
            <button
              type="button"
              className="link-train"
              onClick={() => onJumpCamp(info.camp)}
            >
              去专项营强化 →
            </button>
          </div>
        </div>
      );
    });

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="7 维病根深度诊断报告"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-head">
          <div className="modal-title">9 维病根深度诊断报告 · {scheme.name}</div>
          <button type="button" className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          <CloudBackupNudge
            isSignedIn={isSignedIn}
            archive={archive}
            onOpenSync={onOpenSync}
          />

          <div className="bipolar-card">
            <div className="bipolar-labels">
              <span style={{ color: 'var(--vermilion)' }}>
                语音基础混淆：{pCount} 次 ({total ? pPct : 0}%)
              </span>
              <span style={{ color: 'var(--ochre)' }}>
                键位与操作手误：{mCount} 次 ({total ? mPct : 0}%)
              </span>
            </div>
            <div className="bipolar-track">
              <div
                className="bipolar-phonetic"
                style={{ width: `${total ? pPct : 50}%` }}
              />
              <div
                className="bipolar-motor"
                style={{ width: `${total ? mPct : 50}%` }}
              />
            </div>
            <div style={{ fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
              {verdict}
            </div>
          </div>

          {groupedFamilies.length > 0 && (
            <div>
              <div className="field-label">声旁家族归类提醒（治一字，通一串）</div>
              <div className="diag-grid">
                {groupedFamilies.map(({ family, matchedChars }) => (
                  <div key={family.familyChar} className="family-card">
                    <div className="family-head">
                      <span>
                        「{family.familyChar}」家族 · 命中：{matchedChars.join('、')}
                      </span>
                      <span
                        className={`family-tag ${
                          family.group === 'back_nasal' ? 'back' : 'front'
                        }`}
                      >
                        {family.group === 'back_nasal' ? '后鼻音' : '前鼻音'}{' '}
                        {family.pinyinHint}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                      {family.tip}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {DIAG_CATEGORY_GROUPS.map((group, idx) => (
            <div key={group.key}>
              <div className="field-label">
                {idx + 1}. {group.label}
              </div>
              <div className="diag-grid">{renderCards(group.dims)}</div>
            </div>
          ))}
        </div>

        <div className="modal-foot">
          <button type="button" className="btn-mag danger" onClick={onResetProfile}>
            清空当前统计
          </button>
          <button type="button" className="btn-mag" onClick={onExportImage}>
            导出体检长图 (PNG)
          </button>
          <button type="button" className="btn-mag primary" onClick={onGoAi}>
            ✨ 靶向特训
          </button>
        </div>
      </div>
    </div>
  );
};
