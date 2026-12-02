export type Cat = {
  id: string;
  name: string;
  /** "YYYY-MM-DD"（不明なら推定日） */
  birthday: string;
  /** Avatar.id。未設定なら color + 頭文字で表示 */
  avatarId?: string;
  /** 落款（月齢カードのハンコ）に入れる文字。未設定なら名前（1〜6文字） */
  sealText?: string;
  /** 識別色（アイコン未設定時の背景・リングの色） */
  color: string;
  /** 並び順（小さいほど左） */
  order: number;
  /** 非表示（データは残す） */
  archived: boolean;
  createdAt: number;
};

export type Entry = {
  id: string;
  /** 写っている猫（1匹以上） */
  catIds: string[];
  /** "YYYY-MM-DD" */
  date: string;
  /** 猫ごとの体重 { [catId]: kg }（任意。体調管理は Catlog に任せるので MVP では画面に出さない） */
  weights: Record<string, number>;
  memo: string;
  /** Photo.id の配列（表示順、0〜10枚） */
  photoIds: string[];
  createdAt: number;
  updatedAt: number;
};

export type Photo = {
  id: string;
  entryId: string;
  /** 補正前の画像（長辺1600px程度）。補正のやり直し用 */
  original: Blob;
  /** 表示用の画像（黒猫補正を適用済み。補正なしなら original と同じ） */
  blob: Blob;
  /** 黒猫補正の強さ 0〜100（0 = 補正なし） */
  blackCat: number;
  /** 一覧用のサムネイル（長辺400px程度） */
  thumb: Blob;
  width: number;
  height: number;
};

/** 猫のプロフィールアイコン（円形に切り抜き済み、256px 正方形） */
export type Avatar = {
  id: string;
  catId: string;
  blob: Blob;
};

/** 月齢フォトカード：猫ごと・月ごとのベストショット */
export type MonthlyPick = {
  id: string;
  catId: string;
  /** "YYYY-MM" */
  month: string;
  photoId: string;
  /** カードに入れるひとこと（任意） */
  caption?: string;
  updatedAt: number;
};

export const MAX_PHOTOS_PER_ENTRY = 10;

/** 猫の識別色の候補（アイコンの配色から） */
export const CAT_COLORS = ["#9d3414", "#3d5a8a", "#c9a24a", "#5b7f4a", "#8a5a8a", "#1f1d1b"] as const;
