# ねこアルバム（仮）

うちの子の写真とひとことメモを日付ごとに記録する、写真が主役の PWA。
データはすべて端末内（IndexedDB）に保存し、外部には送信しない。

## 技術構成

- Vite + React 19 + TypeScript
- Tailwind CSS v4（`@tailwindcss/vite`）
- Dexie.js（IndexedDB）/ dexie-react-hooks
- react-router（HashRouter）
- vite-plugin-pwa

## はじめかた

```bash
npm install
npm run dev
```

## 公開（GitHub Pages）

`main` ブランチに push すると、GitHub Actions（`.github/workflows/deploy.yml`）がビルドして
`https://<ユーザー名>.github.io/neko-album/` に公開する。

- 初回だけ、リポジトリの Settings → Pages → Source を「GitHub Actions」にする
- リポジトリ名を変えたときは `vite.config.ts` の `REPO` も合わせる
- 公開前の確認：`npm run build && npm run preview`

写真や記録は各端末のブラウザの中にだけ保存され、リポジトリや GitHub には送られない。

## Android アプリ（Capacitor）

同じコードを Capacitor で Android アプリにしている（`android/` フォルダ）。

```bash
npm run build:android   # Web 部分をビルドして android/ にコピー（コードを変えたら毎回）
npm run android         # 上に加えて Android Studio を開く
```

Android Studio で端末（USB デバッグをオンにした実機かエミュレーター）を選んで ▶ で実行する。

- ビルドには **Java 21** が必要（Android Studio 付属の Java では足りない）。Temurin 21 を入れておく
- 設定は `capacitor.config.ts`（アプリ名・識別子・ステータスバーの色など）。変えたら `npm run build:android`
- Android 版では Service Worker を使わず、画像・バックアップの保存は共有メニュー経由（`src/lib/platform.ts`）
- ▶ で入れたアプリはこの Mac の開発用の鍵で署名される。別の鍵で作ったものに入れ替えるとアプリの削除が必要になり、データも消えるので、先にバックアップを取る
- 署名の鍵ファイル（`*.jks` / `*.keystore`）は `.gitignore` 済み。公開リポジトリに入れない

## ディレクトリ

```
src/
  App.tsx            ルーティングと共通ヘッダー
  types.ts           Cat / Entry / Photo / Avatar の型
  db/db.ts           Dexie のスキーマ
  lib/age.ts         月齢の計算（生後◯ヶ月 / ◯歳◯ヶ月）
  lib/image.ts       画像の縮小
  lib/blackcat.ts    黒猫補正（暗部だけを持ち上げるトーンカーブ）
  lib/seal.ts        落款の文字配置（1〜6文字、縦書き）
  lib/prefs.ts       表示設定の記憶（localStorage）
  lib/card.ts        月齢フォトカードの描画（Canvas、1080×1350）
  lib/backup.ts      バックアップ（ZIP 1ファイル）の作成・復元
  lib/zip.ts         最小限の ZIP 読み書き（無圧縮）
  lib/storage.ts     ブラウザへのデータ保護の依頼・使用量
  lib/platform.ts    Android アプリ／ブラウザの違い（保存・共有）
  db/picks.ts        月ごとのベストショット
  db/cats.ts         猫の保存・並べ替え
  db/entries.ts      記録と写真の保存・削除（縮小・黒猫補正・サムネイル）
  components/
    EntryCard.tsx    タイムラインのカード（写真の横スワイプ）
    EntryGrid.tsx    月ごとのグリッド表示
    BottomNav.tsx    下部タブ（アルバム・月齢カード）
    BackupSection.tsx 設定：データの保存状況・バックアップ・復元
    PhotoSheet.tsx   写真1枚の編集（黒猫補正・並べ替え・削除）
    AvatarCropper.tsx アイコンの円形切り抜き（ドラッグ・ピンチ・ホイール）
    CatAvatar.tsx    猫のプロフィールアイコン（未設定時は色＋頭文字）
  pages/
    Timeline.tsx     タイムライン（トップ）
    EntryEditor.tsx  記録の追加・編集
    Settings.tsx     猫の一覧・並べ替え（書き出しは後で）
    CatForm.tsx      猫の追加・編集
    Cards.tsx        月齢カード：月の一覧
    CardEditor.tsx   月齢カード：写真選択・プレビュー・保存/共有
public/              アプリアイコン（和柄の黒猫）
```

## MVP の範囲

- [x] 猫の登録（名前・誕生日・識別色・印の文字・プロフィールアイコン）、複数匹対応
- [x] 記録の追加：写真0〜10枚・日付・写っている猫（複数可）・メモ（体重は Catlog に任せ、画面には出さない）
- [x] 黒猫補正：写真追加時にワンタップで暗部を持ち上げ（強さ調整・やり直し可）
- [x] 月齢フォトカード：月ごとのベストショットから和柄フレームのカード画像（1080×1350）を生成し保存・共有
- [x] タイムライン：カード表示 / 月別グリッド表示を切り替え、猫で絞り込み
- [x] 記録の編集・削除
- [x] バックアップと復元（全データを ZIP 1ファイルに。別の端末への引っ越しにも使える）
- [x] ブラウザによる自動削除からの保護（navigator.storage.persist）
