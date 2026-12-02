import Dexie, { type EntityTable } from "dexie";
import type { Avatar, Cat, Entry, MonthlyPick, Photo } from "../types";

export const db = new Dexie("neko-album") as Dexie & {
  cats: EntityTable<Cat, "id">;
  entries: EntityTable<Entry, "id">;
  photos: EntityTable<Photo, "id">;
  avatars: EntityTable<Avatar, "id">;
  picks: EntityTable<MonthlyPick, "id">;
};

// インデックスに書くのは検索・並べ替えに使う項目だけ（Blob などは書かない）
// *catIds … 配列の要素ごとにインデックスを張る（「この猫の記録」を検索できる）
db.version(1).stores({
  cats: "id, order",
  entries: "id, date, *catIds",
  photos: "id, entryId",
  avatars: "id, catId",
  // [catId+month] … 「この猫のこの月のベストショット」を1件で引く
  picks: "id, catId, &[catId+month]",
});

export const newId = () => crypto.randomUUID();
