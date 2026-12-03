import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  // アプリの識別子。Google Play に出すと変更できないので、決めたら変えない
  appId: "io.github.tanakayu95.nekoalbum",
  appName: "ねこアルバム",
  webDir: "dist",
  plugins: {
    SystemBars: {
      // ステータスバー・ナビゲーションバーの高さを env(safe-area-inset-*) で受け取る
      insetsHandling: "css",
      initialViewportFitValueHint: "cover",
      // 背景が明るい和紙色なので、端末がダークモードでもアイコンは常に暗い色にする
      // （LIGHT = 明るい背景用の暗いアイコン）
      style: "LIGHT",
    },
  },
};

export default config;
