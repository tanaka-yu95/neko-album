import { db, newId } from "./db";
import type { Entry, Photo } from "../types";
import { resizeImage } from "../lib/image";
import { correctBlob } from "../lib/blackcat";

/** 編集画面で扱う写真 */
export type PhotoDraft = {
  /** 保存済みの写真なら Photo.id */
  id?: string;
  /** 補正前の画像（長辺1600px に縮小済み） */
  original: Blob;
  /** 黒猫補正の強さ 0〜100 */
  blackCat: number;
  /** 新規、または補正の強さを変えたか */
  changed: boolean;
};

export type EntryInput = Pick<Entry, "date" | "catIds" | "memo">;

const FULL = 1600;
const THUMB = 400;

/** 選んだ写真ファイルを、保存用の大きさに縮小する */
export async function prepareOriginal(file: Blob): Promise<Blob> {
  return (await resizeImage(file, FULL, 0.9)).blob;
}

/** 補正をかけた表示用の画像 */
export async function renderDisplay(original: Blob, blackCat: number): Promise<Blob> {
  return blackCat > 0 ? correctBlob(original, blackCat) : original;
}

export async function saveEntry(id: string | undefined, input: EntryInput, drafts: PhotoDraft[]): Promise<string> {
  const existing = id ? await db.entries.get(id) : undefined;
  const entryId = existing?.id ?? newId();

  // 画像の処理は時間がかかるので、トランザクションの外で先に済ませる
  // （Dexie のトランザクション中に関係ない await を挟むと途中で閉じてしまう）
  const newPhotos: Photo[] = [];
  const photoIds: string[] = [];
  for (const d of drafts) {
    const photoId = d.id ?? newId();
    photoIds.push(photoId);
    if (!d.changed && d.id) continue;
    const blob = await renderDisplay(d.original, d.blackCat);
    const { blob: thumb } = await resizeImage(blob, THUMB, 0.8);
    const { width, height } = await imageSize(blob);
    newPhotos.push({ id: photoId, entryId, original: d.original, blob, blackCat: d.blackCat, thumb, width, height });
  }

  const removed = (existing?.photoIds ?? []).filter((p) => !photoIds.includes(p));
  const now = Date.now();

  await db.transaction("rw", db.entries, db.photos, async () => {
    if (removed.length) await db.photos.bulkDelete(removed);
    if (newPhotos.length) await db.photos.bulkPut(newPhotos);
    await db.entries.put({
      id: entryId,
      ...input,
      memo: input.memo.trim(),
      weights: existing?.weights ?? {},
      photoIds,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
  });
  return entryId;
}

async function imageSize(blob: Blob) {
  const bmp = await createImageBitmap(blob);
  const size = { width: bmp.width, height: bmp.height };
  bmp.close();
  return size;
}

export async function deleteEntry(id: string) {
  await db.transaction("rw", db.entries, db.photos, async () => {
    const e = await db.entries.get(id);
    if (!e) return;
    await db.photos.bulkDelete(e.photoIds);
    await db.entries.delete(id);
  });
}
