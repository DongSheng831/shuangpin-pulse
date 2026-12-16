import React from 'react';
import { CAMP_META, type CampCategory } from '../core/corpus/presets';
import { listSchemes } from '../core/schemes/registry';
import type { SchemeId } from '../core/schemes/types';

interface MastheadProps {
  schemeId: SchemeId;
  onChangeScheme: (id: SchemeId) => void;
  currentCategory: CampCategory;
  onSelectCategory: (cat: CampCategory) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  aiLoading: boolean;
  hasDiagAlert: boolean;
  isCloudSignedIn: boolean;
  onRunTargetedTraining: () => void;
  onOpenClassroom: () => void;
  onOpenMemory: () => void;
  onOpenProfile: () => void;
  onOpenMistake: () => void;
  onOpenSync: () => void;
}

export const Masthead: React.FC<MastheadProps> = ({
  schemeId,
  onChangeScheme,
  currentCategory,
  onSelectCategory,
  theme,
  onToggleTheme,
  aiLoading,
  hasDiagAlert,
  isCloudSignedIn,
  onRunTargetedTraining,
  onOpenClassroom,
  onOpenMemory,
  onOpenProfile,
  onOpenMistake,
  onOpenSync
}) => {
  const schemes = listSchemes();

  return (
    <header className="masthead">
      <div className="brand-col">
        <span className="brand-title">双拼诊所</span>
        <select
          className="scheme-select"
          aria-label="切换双拼方案"
          value={schemeId}
          onChange={(e) => onChangeScheme(e.target.value as SchemeId)}
        >
          {schemes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.englishName})
            </option>
          ))}
        </select>
      </div>

      <nav className="camp-nav" aria-label="专项训练营">
        {CAMP_META.map((camp) => (
          <button
            key={camp.id}
            type="button"
            className={`camp-btn ${currentCategory === camp.id ? 'active' : ''}`}
            onClick={() => onSelectCategory(camp.id)}
          >
            {camp.label}
          </button>
        ))}
      </nav>

      <div className="tool-nav">
        <button
          type="button"
          className="tool-btn accent-btn"
          disabled={aiLoading}
          onClick={onRunTargetedTraining}
          title="根据你的 7 维弱点画像与错字记忆自动生成专属靶向短文"
        >
          <svg className="ico" viewBox="0 0 24 24">
            <path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z" />
          </svg>
          <span>{aiLoading ? '生成中...' : '✨ 靶向特训'}</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onOpenClassroom}
          title="小学语文老师标准发音与听音辨别"
        >
          <span>发音课堂</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onOpenMemory}
          title="14 天曲线与顽固错字 SRS 复习档案"
        >
          <span>长期记忆</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onOpenProfile}
          title="语音基础 vs 操作手误 7 维深度报告"
        >
          <span>深度诊断</span>
          {hasDiagAlert && <span className="dot-alert" />}
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onOpenMistake}
          title="投喂平时聊天打错的词"
        >
          <span>错词</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onOpenSync}
          title="可选跨设备云端同步"
        >
          {isCloudSignedIn && <span className="dot-sync" />}
          <span>{isCloudSignedIn ? '已同步' : '登录同步'}</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onToggleTheme}
          title="切换白刊 / 墨刊"
        >
          <svg className="ico" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="5" />
            <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
          </svg>
          <span>{theme === 'dark' ? '白刊' : '墨刊'}</span>
        </button>
      </div>
    </header>
  );
};
