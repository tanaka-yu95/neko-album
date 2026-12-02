import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import type { Cat } from "../types";

type Props = {
  cat: Pick<Cat, "name" | "color" | "avatarId">;
  /** px */
  size?: number;
  /** 選択中などにリングを付ける */
  ring?: boolean;
  className?: string;
  /** 保存前のプレビュー用。Blob = これを表示 / null = アイコンなしとして表示 */
  override?: Blob | null;
};

/** 猫のプロフィールアイコン。未設定なら識別色の丸に頭文字 */
export default function CatAvatar({ cat, size = 32, ring = false, className = "", override }: Props) {
  const avatar = useLiveQuery(
    () => (cat.avatarId ? db.avatars.get(cat.avatarId) : undefined),
    [cat.avatarId],
  );
  const url = useObjectUrl(override === undefined ? avatar?.blob : (override ?? undefined));

  const style = {
    width: size,
    height: size,
    backgroundColor: cat.color,
    boxShadow: ring ? `0 0 0 2px var(--color-paper), 0 0 0 4px ${cat.color}` : undefined,
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold text-paper ${className}`}
      style={style}
      title={cat.name}
    >
      {url ? (
        <img src={url} alt={cat.name} className="h-full w-full object-cover" />
      ) : (
        <span style={{ fontSize: size * 0.45 }}>{[...cat.name][0] ?? "?"}</span>
      )}
    </span>
  );
}

/** 写っている猫のアイコンを少し重ねて並べる */
export function CatAvatarStack({ cats, size = 24 }: { cats: Cat[]; size?: number }) {
  return (
    <span className="inline-flex">
      {cats.map((c, i) => (
        <span key={c.id} style={{ marginLeft: i === 0 ? 0 : -size * 0.3 }} className="rounded-full ring-2 ring-paper">
          <CatAvatar cat={c} size={size} />
        </span>
      ))}
    </span>
  );
}

/** Blob から表示用 URL を作り、不要になったら解放する */
export function useObjectUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return setUrl(undefined);
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}
