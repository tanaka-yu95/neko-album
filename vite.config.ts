import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// GitHub Pages では https://<ユーザー名>.github.io/neko-album/ で公開するので、本番ビルドだけ base を付ける。
// リポジトリ名を変えたときは、ここも同じ名前にする
const REPO = "neko-album";

export default defineConfig(({ mode }) => ({
  // build と preview はどちらも mode が "production"（dev サーバーと Android アプリは "/"）
  base: mode === "production" ? `/${REPO}/` : "/",
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Android アプリ（npm run build:android）では Service Worker を使わない
      disable: mode === "android",
      registerType: "autoUpdate",
      includeAssets: ["favicon-32.png", "apple-touch-icon.png"],
      workbox: {
        globPatterns: ["**/*.{js,css,html,png}"],
        // 筆文字フォントは文字ごとに約120ファイル（計9MB）に分かれているので、最初に全部は取らず、
        // 使った分だけキャッシュする（一度カードを作った猫の落款は、オフラインでも描ける）
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === "font",
            handler: "CacheFirst",
            options: { cacheName: "fonts", expiration: { maxEntries: 200 } },
          },
        ],
      },
      manifest: {
        name: "ねこアルバム",
        short_name: "ねこアルバム",
        description: "うちの子の写真と成長日記",
        lang: "ja",
        theme_color: "#9d3414",
        background_color: "#f5efe3",
        display: "standalone",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
}));
