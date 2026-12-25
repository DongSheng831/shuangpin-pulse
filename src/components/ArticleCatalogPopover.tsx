import React, { useMemo, useState } from 'react';
import {
  getArticleTopicLabel,
  TOPIC_META,
  TOPIC_ORDER,
  type ArticleItem,
  type TopicGenre
} from '../core/corpus/presets';
import { ModalCloseButton } from './ModalCloseButton';

interface ArticleCatalogPopoverProps {
  open: boolean;
  articles: ArticleItem[];
  currentArticleId: string;
  visitedIds: string[];
  onSelectArticle: (article: ArticleItem) => void;
  onClose: () => void;
}

function countHanzi(text: string): number {
  const matches = text.match(/[\u4e00-\u9fa5]/g);
  return matches ? matches.length : 0;
}

export const ArticleCatalogPopover: React.FC<ArticleCatalogPopoverProps> = ({
  open,
  articles,
  currentArticleId,
  visitedIds,
  onSelectArticle,
  onClose
}) => {
  const [selectedTopic, setSelectedTopic] = useState<'all' | TopicGenre>('all');

  const visitedSet = useMemo(() => new Set(visitedIds), [visitedIds]);

  const filteredArticles = useMemo(() => {
    if (selectedTopic === 'all') return articles;
    return articles.filter((a) => a.topic === selectedTopic);
  }, [articles, selectedTopic]);

  if (!open) return null;

  return (
    <div
      className="catalog-popover"
      role="dialog"
      aria-label="综合摸底文章目录"
    >
      <div className="catalog-head">
        <span className="catalog-head-title">综合摸底 · 文章目录</span>
        <div className="catalog-head-right">
          <span className="catalog-head-count tabular-nums">
            {filteredArticles.length} 篇
          </span>
          <ModalCloseButton
            className="catalog-close-btn"
            onClick={onClose}
            ariaLabel="关闭目录"
          />
        </div>
      </div>

      <div className="catalog-filter-tabs" role="tablist" aria-label="按题材筛选">
        <button
          type="button"
          role="tab"
          aria-selected={selectedTopic === 'all'}
          className={`catalog-filter-tab ${selectedTopic === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedTopic('all')}
        >
          全部
        </button>
        {TOPIC_ORDER.map((topic) => (
          <button
            key={topic}
            type="button"
            role="tab"
            aria-selected={selectedTopic === topic}
            className={`catalog-filter-tab ${selectedTopic === topic ? 'active' : ''}`}
            onClick={() => setSelectedTopic(topic)}
          >
            {TOPIC_META[topic].label}
          </button>
        ))}
      </div>

      <div className="catalog-list">
        {filteredArticles.map((item) => {
          const isCurrent = item.id === currentArticleId;
          const isVisited = visitedSet.has(item.id);
          const hanCount = countHanzi(item.text);

          return (
            <button
              key={item.id}
              type="button"
              className={`catalog-row ${isCurrent ? 'active' : ''}`}
              onClick={(e) => {
                onSelectArticle(item);
                e.currentTarget.blur();
              }}
            >
              <span className="catalog-row-left">
                <span className="catalog-row-topic">
                  {getArticleTopicLabel(item)}
                </span>
                <span className="catalog-row-title">{item.title}</span>
              </span>
              <span className="catalog-row-right tabular-nums">
                {isVisited && (
                  <span
                    className="catalog-visited-dot"
                    title="已练过"
                    aria-label="已练过"
                  />
                )}
                <span className="catalog-char-count">{hanCount} 字</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
