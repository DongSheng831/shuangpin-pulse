import React from 'react';
import { CONTACT_INFO } from '../core/contact';

const CHUNK_RELOAD_KEY = 'shuangpin_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

export function isChunkLoadError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : String(error ?? '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError|Expected a JavaScript|text\/html/i.test(
    msg
  );
}

export function tryReloadForStaleChunk(): boolean {
  try {
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
    const now = Date.now();
    if (Number.isFinite(last) && now - last < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  isStaleChunk: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false, isStaleChunk: false };

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return {
      hasError: true,
      isStaleChunk: isChunkLoadError(error)
    };
  }

  componentDidCatch(error: unknown): void {
    if (isChunkLoadError(error)) {
      tryReloadForStaleChunk();
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main
        style={{
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px 16px',
          background: 'var(--bg-paper, #FAF9F6)',
          color: 'var(--ink-primary, #111111)',
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
        }}
      >
        <section
          style={{
            width: '100%',
            maxWidth: 440,
            border: '1px solid var(--line-hair, rgba(17,17,17,0.16))',
            padding: '28px 24px',
            background: 'var(--bg-card, var(--bg-paper, #FFFFFF))',
            lineHeight: 1.7
          }}
        >
          <h1
            style={{
              margin: '0 0 10px',
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.02em'
            }}
          >
            {this.state.isStaleChunk ? '页面版本已更新' : '页面遇到了一点故障'}
          </h1>
          <p
            style={{
              margin: '0 0 18px',
              fontSize: 13.5,
              color: 'var(--ink-secondary, #555555)'
            }}
          >
            {this.state.isStaleChunk
              ? '站点刚刚发布了新版本，正在尝试自动刷新；若未恢复，请点击下方按钮重新加载。'
              : '请先尝试刷新页面恢复；你的本地练习档案仍保留在浏览器中。若问题持续，请通过下方方式联系反馈。'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              width: '100%',
              padding: '10px 16px',
              border: '1px solid var(--ink-primary, #111111)',
              background: 'var(--ink-primary, #111111)',
              color: 'var(--bg-paper, #FAF9F6)',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            立即刷新页面
          </button>
          <div
            style={{
              marginTop: 20,
              paddingTop: 14,
              borderTop: '1px solid var(--line-hair, rgba(17,17,17,0.14))',
              fontSize: 12.5,
              color: 'var(--ink-secondary, #555555)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6
            }}
          >
            <div>QQ：{CONTACT_INFO.qq}</div>
            <div>
              邮箱：
              <a
                href={`mailto:${CONTACT_INFO.email}`}
                style={{ color: 'inherit', textDecoration: 'underline' }}
              >
                {CONTACT_INFO.email}
              </a>
            </div>
            <div>
              <a
                href={CONTACT_INFO.githubIssuesUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'inherit', textDecoration: 'underline' }}
              >
                GitHub Issues 反馈 ↗
              </a>
            </div>
          </div>
        </section>
      </main>
    );
  }
}
