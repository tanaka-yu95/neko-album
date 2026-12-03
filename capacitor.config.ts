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
      // アイコンの色は、表示設定（ライト/ダーク）に合わせてアプリから切り替える（src/lib/theme.ts）
    },
  },
};

export default config;
