import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

function devAiDiagnoseFallbackPlugin(): Plugin {
  const reply = (_req: unknown, res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (b: string) => void }) => {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ available: false, fallbackReason: 'local_preview' }));
  };
  return {
    name: 'dev-ai-diagnose-fallback',
    configureServer(server) {
      server.middlewares.use('/api/ai-diagnose', reply);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/ai-diagnose', reply);
    }
  };
}

export default defineConfig({
  plugins: [
    devAiDiagnoseFallbackPlugin(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'og-cover.svg', 'robots.txt'],
      manifest: {
        name: '双拼诊所 · Shuangpin Pulse',
        short_name: '双拼诊所',
        description:
          '面向所有人的公开双拼诊断与 AI 靶向训练 Web 应用，支持自然码、小鹤、微软、搜狗、智能 ABC。',
        theme_color: '#FAF9F6',
        background_color: '#FAF9F6',
        display: 'standalone',
        lang: 'zh-CN',
        icons: [
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api\//, /^\/robots\.txt$/, /^\/sitemap\.xml$/],
        globPatterns: ['**/*.{js,css,html,svg,png,ico,txt,mp3}']
      }
    })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-pinyin': ['pinyin-pro'],
          'vendor-supabase': ['@supabase/supabase-js']
        }
      }
    }
  }
});
