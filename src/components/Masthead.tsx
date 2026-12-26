import React, { useEffect, useRef, useState } from 'react';
import { CAMP_META, type CampCategory } from '../core/corpus/presets';
import { BOARD_MIN_ACCURACY } from '../core/leaderboard/constants';
import type { CustomShuangpinScheme } from '../core/schemes/customSchemes';
import { SCHEME_META_LIST } from '../core/schemes/meta';
import type { SchemeId } from '../core/schemes/types';

interface MastheadProps {
  schemeId: SchemeId;
  activeSchemeName: string;
  customSchemes: CustomShuangpinScheme[];
  onChangeScheme: (id: SchemeId) => void;
  onOpenCustomSchemeModal: () => void;
  onExportCustomScheme: (scheme: CustomShuangpinScheme) => void;
  onDeleteCustomScheme: (id: string) => void;
  currentCategory: CampCategory;
  isClinicalMode: boolean;
  isTargetedMode: boolean;
  onSelectCategory: (cat: CampCategory) => void;
  onEnterClinicalMode: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  aiLoading: boolean;
  hasDiagAlert: boolean;
  isCloudSignedIn: boolean;
  userLabel: string | null;
  onRunTargetedTraining: () => void;
  onOpenClassroom: () => void;
  onOpenMemory: () => void;
  onOpenProfile: () => void;
  onOpenMistake: () => void;
  onOpenWeeklyBoard: () => void;
  onOpenSync: () => void;
  onOpenDonate: () => void;
  onOpenContact: () => void;
}

type OpenMenu = 'scheme' | 'camp' | 'clinic' | 'mobile' | null;

export const Masthead: React.FC<MastheadProps> = ({
  schemeId,
  activeSchemeName,
  customSchemes,
  onChangeScheme,
  onOpenCustomSchemeModal,
  onExportCustomScheme,
  onDeleteCustomScheme,
  currentCategory,
  isClinicalMode,
  isTargetedMode,
  onSelectCategory,
  onEnterClinicalMode,
  theme,
  onToggleTheme,
  aiLoading,
  hasDiagAlert,
  isCloudSignedIn,
  userLabel,
  onRunTargetedTraining,
  onOpenClassroom,
  onOpenMemory,
  onOpenProfile,
  onOpenMistake,
  onOpenWeeklyBoard,
  onOpenSync,
  onOpenDonate,
  onOpenContact
}) => {
  const schemes = SCHEME_META_LIST;
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };

    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const isCampMode = !isClinicalMode && !isTargetedMode;
  const currentCampLabel =
    CAMP_META.find((c) => c.id === currentCategory)?.label || '专项训练';

  return (
    <header ref={headerRef} className="masthead">
      {/* 1. 左侧：品牌标题 + 斜杠 + 无边框方案切换 */}
      <div className="brand-col">
        <h1 className="brand-title">
          双拼诊所
          <span className="sr-only"> — 免费在线自然码双拼打字练习、盲区诊断与测速工具</span>
        </h1>
        <span className="brand-slash" aria-hidden="true">
          /
        </span>
        <div className="masthead-dropdown scheme-more-dropdown">
          <button
            type="button"
            className="masthead-trigger scheme-trigger"
            aria-haspopup="menu"
            aria-expanded={openMenu === 'scheme'}
            aria-controls="scheme-dropdown-panel"
            aria-label="切换双拼方案"
            onClick={() =>
              setOpenMenu((prev) => (prev === 'scheme' ? null : 'scheme'))
            }
          >
            <span>{activeSchemeName}</span>
            <span className="nav-caret" aria-hidden="true">
              ▾
            </span>
          </button>

          {openMenu === 'scheme' && (
            <div
              id="scheme-dropdown-panel"
              className="scheme-dropdown-panel"
              role="menu"
              aria-label="双拼方案列表"
            >
              <div className="masthead-menu-group-label">内置方案</div>
              {schemes.map((s) => {
                const active = s.id === schemeId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    className={`scheme-dropdown-item ${active ? 'active' : ''}`}
                    onClick={(e) => {
                      onChangeScheme(s.id);
                      setOpenMenu(null);
                      e.currentTarget.blur();
                    }}
                  >
                    <span>{s.name}</span>
                    {active && (
                      <span className="scheme-menu-check" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}

              {customSchemes.length > 0 && (
                <>
                  <div className="masthead-menu-divider" />
                  <div className="masthead-menu-group-label">自定义方案</div>
                  {customSchemes.map((cs) => {
                    const active = cs.id === schemeId;
                    return (
                      <div
                        key={cs.id}
                        className={`scheme-dropdown-row ${active ? 'active' : ''}`}
                      >
                        <button
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          className={`scheme-dropdown-item scheme-dropdown-item-main ${
                            active ? 'active' : ''
                          }`}
                          onClick={(e) => {
                            onChangeScheme(cs.id as SchemeId);
                            setOpenMenu(null);
                            e.currentTarget.blur();
                          }}
                        >
                          <span className="scheme-custom-name">{cs.name}</span>
                          {active && (
                            <span className="scheme-menu-check" aria-hidden="true">
                              ✓
                            </span>
                          )}
                        </button>
                        <div className="scheme-row-actions">
                          <button
                            type="button"
                            className="scheme-row-icon-btn"
                            title={`导出「${cs.name}」JSON`}
                            aria-label={`导出「${cs.name}」JSON`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onExportCustomScheme(cs);
                            }}
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            className="scheme-row-icon-btn danger"
                            title={`删除「${cs.name}」`}
                            aria-label={`删除「${cs.name}」`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteCustomScheme(cs.id);
                            }}
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              <div className="masthead-menu-divider" />
              <button
                type="button"
                role="menuitem"
                className="scheme-dropdown-import-btn"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenCustomSchemeModal();
                }}
              >
                <span>+ 导入自定义方案</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. 中间：核心练习模式（纯文字排版，底部 2px 实线高亮，桌面端展示） */}
      <nav className="mode-nav desktop-only" aria-label="核心练习模式">
        <div className="masthead-dropdown">
          <button
            type="button"
            className={`nav-tab ${isCampMode ? 'active' : ''}`}
            aria-haspopup="menu"
            aria-expanded={openMenu === 'camp'}
            onClick={() =>
              setOpenMenu((prev) => (prev === 'camp' ? null : 'camp'))
            }
          >
            <span>{isCampMode ? currentCampLabel : '专项训练'}</span>
            <span className="nav-caret" aria-hidden="true">
              ▾
            </span>
          </button>
          {openMenu === 'camp' && (
            <div className="masthead-menu" role="menu" aria-label="专项训练营">
              {CAMP_META.map((camp) => {
                const isSelected = isCampMode && currentCategory === camp.id;
                return (
                  <button
                    key={camp.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    className={`masthead-menu-item ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      onSelectCategory(camp.id);
                      setOpenMenu(null);
                    }}
                  >
                    <span>{camp.label}</span>
                    {isSelected && <span className="menu-check">·</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          className={`nav-tab ${isClinicalMode ? 'active' : ''}`}
          onClick={() => {
            setOpenMenu(null);
            onEnterClinicalMode();
          }}
          title={`60 秒临床压测 · 首键启动倒计时，准确率 ≥ ${BOARD_MIN_ACCURACY}% 计入周度稳健榜`}
        >
          <span>60s 压测</span>
        </button>

        <button
          type="button"
          className={`nav-tab ${isTargetedMode ? 'active' : ''}`}
          disabled={aiLoading}
          onClick={() => {
            setOpenMenu(null);
            onRunTargetedTraining();
          }}
          title="根据你的 9 维弱点画像与错字记忆自动生成专属靶向短文"
        >
          <span>{aiLoading ? '生成中...' : '靶向特训'}</span>
          <span className="nav-hint-dot" aria-hidden="true" />
        </button>
      </nav>

      {/* 3. 右侧：病历库 / 周榜 / 登录 / 纯图标主题切换 */}
      <div className="tool-nav">
        <div className="masthead-dropdown mobile-only-dropdown">
          <button
            type="button"
            className="tool-link"
            aria-haspopup="menu"
            aria-expanded={openMenu === 'mobile'}
            onClick={() =>
              setOpenMenu((prev) => (prev === 'mobile' ? null : 'mobile'))
            }
          >
            <span>菜单</span>
            <span className="nav-caret" aria-hidden="true">
              ▾
            </span>
            {hasDiagAlert && <span className="nav-alert-dot" aria-hidden="true" />}
          </button>
          {openMenu === 'mobile' && (
            <div
              className="masthead-menu align-right mobile-nav-menu"
              role="menu"
              aria-label="练习模式与病历库"
            >
              <div className="masthead-menu-group-label">练习模式</div>
              {CAMP_META.map((camp) => {
                const isSelected = isCampMode && currentCategory === camp.id;
                return (
                  <button
                    key={camp.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    className={`masthead-menu-item ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      onSelectCategory(camp.id);
                      setOpenMenu(null);
                    }}
                  >
                    <span>{camp.label}</span>
                    {isSelected && <span className="menu-check">·</span>}
                  </button>
                );
              })}
              <button
                type="button"
                role="menuitemradio"
                aria-checked={isClinicalMode}
                className={`masthead-menu-item ${isClinicalMode ? 'active' : ''}`}
                onClick={() => {
                  setOpenMenu(null);
                  onEnterClinicalMode();
                }}
              >
                <span>60s 压测</span>
                {isClinicalMode && <span className="menu-check">·</span>}
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={aiLoading}
                className={`masthead-menu-item ${isTargetedMode ? 'active' : ''}`}
                onClick={() => {
                  setOpenMenu(null);
                  onRunTargetedTraining();
                }}
              >
                <span>{aiLoading ? '生成中...' : '靶向特训'}</span>
                {isTargetedMode && <span className="menu-check">·</span>}
              </button>

              <div className="masthead-menu-divider" />
              <div className="masthead-menu-group-label">病历库</div>
              <button
                type="button"
                role="menuitem"
                className="masthead-menu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenProfile();
                }}
              >
                <span>深度诊断</span>
                {hasDiagAlert && <span className="dot-alert" />}
              </button>
              <button
                type="button"
                role="menuitem"
                className="masthead-menu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenMistake();
                }}
              >
                <span>错词</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="masthead-menu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenMemory();
                }}
              >
                <span>长期记忆</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="masthead-menu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenClassroom();
                }}
              >
                <span>发音课堂</span>
              </button>
              <div className="masthead-menu-divider" />
              <button
                type="button"
                role="menuitem"
                className="masthead-menu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenDonate();
                }}
              >
                <span>赞赏支持</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="masthead-menu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenContact();
                }}
              >
                <span>联系反馈</span>
              </button>
            </div>
          )}
        </div>

        <div className="masthead-dropdown desktop-only">
          <button
            type="button"
            className="tool-link"
            aria-haspopup="menu"
            aria-expanded={openMenu === 'clinic'}
            onClick={() =>
              setOpenMenu((prev) => (prev === 'clinic' ? null : 'clinic'))
            }
          >
            <span>病历库</span>
            <span className="nav-caret" aria-hidden="true">
              ▾
            </span>
            {hasDiagAlert && <span className="nav-alert-dot" aria-hidden="true" />}
          </button>
          {openMenu === 'clinic' && (
            <div
              className="masthead-menu align-right"
              role="menu"
              aria-label="病历库工具"
            >
              <button
                type="button"
                role="menuitem"
                className="masthead-menu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenProfile();
                }}
              >
                <span>深度诊断</span>
                {hasDiagAlert && <span className="dot-alert" />}
              </button>
              <button
                type="button"
                role="menuitem"
                className="masthead-menu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenMistake();
                }}
              >
                <span>错词</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="masthead-menu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenMemory();
                }}
              >
                <span>长期记忆</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="masthead-menu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenClassroom();
                }}
              >
                <span>发音课堂</span>
              </button>
              <div className="masthead-menu-divider" />
              <button
                type="button"
                role="menuitem"
                className="masthead-menu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenDonate();
                }}
              >
                <span>赞赏支持</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="masthead-menu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenContact();
                }}
              >
                <span>联系反馈</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="tool-link"
          onClick={() => {
            setOpenMenu(null);
            onOpenWeeklyBoard();
          }}
          title={`Weekly Index 周度稳健榜 · 准确率 ≥ ${BOARD_MIN_ACCURACY}% 入榜`}
        >
          <span>周榜</span>
        </button>

        <button
          type="button"
          className="tool-link"
          onClick={() => {
            setOpenMenu(null);
            onOpenSync();
          }}
          title="可选跨设备云端同步"
        >
          {isCloudSignedIn && <span className="dot-sync" />}
          <span>{isCloudSignedIn ? userLabel || '匿名诊友' : '登录'}</span>
        </button>

        <button
          type="button"
          className="tool-icon-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? '切换白刊' : '切换墨刊'}
          aria-label={theme === 'dark' ? '切换白刊' : '切换墨刊'}
        >
          {theme === 'dark' ? (
            <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="4.5" />
              <path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77" />
            </svg>
          ) : (
            <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
            </svg>
          )}
        </button>
      </div>
    </header>
  );
};
