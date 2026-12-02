import { db, newId } from "./db";
import type { Cat } from "../types";

export type CatInput = Pick<Cat, "name" | "birthday" | "color" | "sealText" | "archived">;

/**
 * 猫を保存する。
 * avatar: Blob = 新しいアイコンに差し替え / null = アイコンを外す / undefined = 変更なし
 */
export async function saveCat(id: string | undefined, input: CatInput, avatar?: Blob | null): Promise<string> {
  return db.transaction("rw", db.cats, db.avatars, async () => {
    const existing = id ? await db.cats.get(id) : undefined;
    const catId = existing?.id ?? newId();

    let avatarId = existing?.avatarId;
    if (avatar !== undefined) {
      if (avatarId) await db.avatars.delete(avatarId);
      avatarId = undefined;
      if (avatar) {
        avatarId = newId();
        await db.avatars.add({ id: avatarId, catId, blob: avatar });
      }
    }

    const sealText = input.sealText?.trim() || undefined;

    if (existing) {
      await db.cats.put({ ...existing, ...input, sealText, avatarId });
    } else {
      const last = await db.cats.orderBy("order").last();
      await db.cats.add({
        id: catId,
        ...input,
        sealText,
        avatarId,
        order: (last?.order ?? -1) + 1,
        createdAt: Date.now(),
      });
    }
    return catId;
  });
}

/** 並び順を1つ上（-1）または下（+1）に動かす */
export async function moveCat(id: string, dir: -1 | 1) {
  await db.transaction("rw", db.cats, async () => {
    const cats = await db.cats.orderBy("order").toArray();
    const i = cats.findIndex((c) => c.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= cats.length) return;
    [cats[i], cats[j]] = [cats[j], cats[i]];
    await Promise.all(cats.map((c, order) => db.cats.update(c.id, { order })));
  });
}
