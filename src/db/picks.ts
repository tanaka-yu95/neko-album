import { db } from "./db";
import type { Entry, MonthlyPick, Photo } from "../types";

/** 猫×月 で1件。id を決め打ちにして、取得・上書きを簡単にする */
export const pickId = (catId: string, month: string) => `${catId}:${month}`;

export async function savePick(catId: string, month: string, patch: Partial<Pick<MonthlyPick, "photoId" | "caption">>) {
  const id = pickId(catId, month);
  const cur = await db.picks.get(id);
  await db.picks.put({
    id,
    catId,
    month,
    photoId: patch.photoId ?? cur?.photoId ?? "",
    caption: patch.caption ?? cur?.caption,
    updatedAt: Date.now(),
  });
}

/** "YYYY-MM" を1ヶ月ずらす */
export function addMonth(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** その月の最後の日（"YYYY-MM-DD"） */
export function monthEnd(month: string) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m, 0);
  return `${month}-${String(d.getDate()).padStart(2, "0")}`;
}

export type MonthPhoto = { photo: Photo; entry: Entry };

/** ある猫のある月の写真（日付の古い順、記録内の並び順） */
export async function photosOfMonth(catId: string, month: string): Promise<MonthPhoto[]> {
  const entries = (await db.entries.toArray())
    .filter((e) => e.catIds.includes(catId) && e.date.startsWith(month) && e.photoIds.length > 0)
    .sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1));
  const out: MonthPhoto[] = [];
  for (const entry of entries) {
    const photos = await db.photos.bulkGet(entry.photoIds);
    for (const photo of photos) if (photo) out.push({ photo, entry });
  }
  return out;
}
