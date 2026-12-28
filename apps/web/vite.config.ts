import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 새 버전은 받아 두기만 하고, 언제 바꿀지는 AppUpdater가 정한다
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: '심야 책방',
        short_name: '심야 책방',
        description: '목표, 할 일, 독서를 함께 관리해요',
        lang: 'ko',
        theme_color: '#115e59',
        background_color: '#f2f6f5',
        // 폰에서 앱 아이콘을 길게 누르면 나온다. 끌어서 홈 화면에 따로 둘 수도 있다
        shortcuts: [
          { name: '할 일 추가', url: '/?add=task', icon: 'task' },
          { name: '독서 기록', url: '/?add=reading', icon: 'reading' },
          { name: '검색', url: '/search', icon: 'search' },
        ].map(({ icon, ...shortcut }) => ({
          ...shortcut,
          icons: [{ src: `/shortcut-${icon}.png`, sizes: '192x192', type: 'image/png' }],
        })),
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        importScripts: ['/push-sw.js'],
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,woff2}'],
        // 인바디 이미지를 읽을 때만 쓰는 큰 파일이라 앱을 설치할 때 미리 받지 않는다
        globIgnores: ['**/tesseract-core-*.js', '**/worker.min-*.js'],
        // 구글 로그인처럼 서버로 가는 주소에는 앱 화면을 대신 보여 주지 않는다
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // 인터넷이 없을 때만 마지막으로 받은 내용을 보여 준다
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && /^\/api\/(?!auth|admin|export|invites|push|search|books\/search)/.test(url.pathname),
            handler: 'NetworkFirst',
            options: { cacheName: 'api', expiration: { maxEntries: 200 } },
          },
        ],
      },
    }),
  ],
  resolve: { alias: { '@': `${import.meta.dirname}/src` } },
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
