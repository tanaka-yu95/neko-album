import { db } from "../db/db";
import type { Avatar, Cat, Entry, MonthlyPick, Photo } from "../types";
import { createZip, readZip, type ZipInput } from "./zip";

/**
 * バックアップ（1つの ZIP）
 *   backup.json                 猫・記録・月齢カードの選択・写真の情報
 *   photos/<id>/original.jpg    補正前の写真
 *   photos/<id>/display.jpg     黒猫補正後の写真（補正している写真だけ）
 *   photos/<id>/thumb.jpg       サムネイル
 *   avatars/<id>.jpg            プロフィールアイコン
 */

const APP = "neko-album";
const VERSION = 1;

type PhotoMeta = Omit<Photo, "original" | "blob" | "thumb"> & { hasDisplay: boolean };
type AvatarMeta = Omit<Avatar, "blob">;

type BackupJson = {
  app: typeof APP;
  version: number;
  exportedAt: string;
  cats: Cat[];
  entries: Entry[];
  picks: MonthlyPick[];
  photos: PhotoMeta[];
  avatars: AvatarMeta[];
};

export type BackupSummary = { cats: number; entries: number; photos: number; exportedAt: string };

export async function createBackup(onProgress?: (p: number) => void): Promise<{ blob: Blob; fileName: string; summary: BackupSummary }> {
  const [cats, entries, picks, photos, avatars] = await Promise.all([
    db.cats.toArray(),
    db.entries.toArray(),
    db.picks.toArray(),
    db.photos.toArray(),
    db.avatars.toArray(),
  ]);

  const files: ZipInput[] = [];
  const photoMeta: PhotoMeta[] = photos.map((p) => {
    // 補正なしなら表示用の画像は元画像と同じなので入れない
    const hasDisplay = p.blackCat > 0;
    files.push({ name: `photos/${p.id}/original.jpg`, data: p.original });
    if (hasDisplay) files.push({ name: `photos/${p.id}/display.jpg`, data: p.blob });
    files.push({ name: `photos/${p.id}/thumb.jpg`, data: p.thumb });
    return { id: p.id, entryId: p.entryId, blackCat: p.blackCat, width: p.width, height: p.height, hasDisplay };
  });
  const avatarMeta: AvatarMeta[] = avatars.map((a) => {
    files.push({ name: `avatars/${a.id}.jpg`, data: a.blob });
    return { id: a.id, catId: a.catId };
  });

  const now = new Date();
  const json: BackupJson = {
    app: APP,
    version: VERSION,
    exportedAt: now.toISOString(),
    cats,
    entries,
    picks,
    photos: photoMeta,
    avatars: avatarMeta,
  };
  files.unshift({ name: "backup.json", data: new Blob([JSON.stringify(json, null, 1)], { type: "application/json" }) });

  const blob = await createZip(files, onProgress);
  const p = (n: number) => String(n).padStart(2, "0");
  const fileName = `neko-album-backup_${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.zip`;
  return { blob, fileName, summary: { cats: cats.length, entries: entries.length, photos: photos.length, exportedAt: json.exportedAt } };
}

/** バックアップを読み込んで中身を確認する（まだ書き込まない） */
export async function readBackup(file: Blob) {
  const zip = await readZip(file);
  const jsonBlob = zip.get("backup.json");
  if (!jsonBlob) throw new Error("ねこアルバムのバックアップではないようです");
  const json = JSON.parse(await jsonBlob.text()) as BackupJson;
  if (json.app !== APP) throw new Error("ねこアルバムのバックアップではないようです");
  if (json.version > VERSION) throw new Error("新しいバージョンのアプリで作られたバックアップです。アプリを更新してから読み込んでください");

  // 写真ファイルがそろっているか先に確かめる
  for (const p of json.photos) {
    if (!zip.has(`photos/${p.id}/original.jpg`) || !zip.has(`photos/${p.id}/thumb.jpg`)) {
      throw new Error("バックアップの写真の一部が見つかりません。ファイルが壊れている可能性があります");
    }
  }
  const summary: BackupSummary = { cats: json.cats.length, entries: json.entries.length, photos: json.photos.length, exportedAt: json.exportedAt };
  return { zip, json, summary };
}

/** 今のデータをすべて消して、バックアップの内容に置き換える */
export async function restoreBackup({ zip, json }: Awaited<ReturnType<typeof readBackup>>) {
  const jpeg = (b: Blob) => (b.type ? b : new Blob([b], { type: "image/jpeg" }));
  const get = (name: string) => jpeg(zip.get(name)!);

  const photos: Photo[] = json.photos.map((m) => {
    const original = get(`photos/${m.id}/original.jpg`);
    return {
      id: m.id,
      entryId: m.entryId,
      blackCat: m.blackCat,
      width: m.width,
      height: m.height,
      original,
      blob: m.hasDisplay && zip.has(`photos/${m.id}/display.jpg`) ? get(`photos/${m.id}/display.jpg`) : original,
      thumb: get(`photos/${m.id}/thumb.jpg`),
    };
  });
  const avatars: Avatar[] = json.avatars.flatMap((a) => (zip.has(`avatars/${a.id}.jpg`) ? [{ ...a, blob: get(`avatars/${a.id}.jpg`) }] : []));
  const avatarIds = new Set(avatars.map((a) => a.id));
  // アイコンの画像が欠けていたら、アイコンなしとして戻す
  const cats = json.cats.map((c) => (c.avatarId && !avatarIds.has(c.avatarId) ? { ...c, avatarId: undefined } : c));

  // IndexedDB に保存する前に Blob を実体化しておく（ZIP の一部を指したままだと、元ファイルを消すと読めなくなる環境がある）
  const solid = async (b: Blob) => new Blob([await b.arrayBuffer()], { type: b.type || "image/jpeg" });
  for (const p of photos) {
    const same = p.blob === p.original;
    p.original = await solid(p.original);
    p.blob = same ? p.original : await solid(p.blob);
    p.thumb = await solid(p.thumb);
  }
  for (const a of avatars) a.blob = await solid(a.blob);

  await db.transaction("rw", [db.cats, db.entries, db.photos, db.avatars, db.picks], async () => {
    await Promise.all([db.cats.clear(), db.entries.clear(), db.photos.clear(), db.avatars.clear(), db.picks.clear()]);
    await db.cats.bulkPut(cats);
    await db.entries.bulkPut(json.entries);
    await db.photos.bulkPut(photos);
    await db.avatars.bulkPut(avatars);
    await db.picks.bulkPut(json.picks);
  });
}
