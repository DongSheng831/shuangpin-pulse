import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

function devTtsFallbackPlugin(): Plugin {
  return {
    name: 'dev-tts-fallback',
    configureServer(server) {
      server.middlewares.use('/api/tts', (_req, res) => {
        res.statusCode = 204;
        res.setHeader('Cache-Control', 'no-store');
        res.end();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/tts', (_req, res) => {
        res.statusCode = 204;
        res.setHeader('Cache-Control', 'no-store');
        res.end();
      });
    }
  };
}

export default defineConfig({
  plugins: [
    devTtsFallbackPlugin(),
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
        navigateFallbackDenylist: [/^\/api\//],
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
