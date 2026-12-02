import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import { photosOfMonth, pickId, savePick } from "../db/picks";
import { useObjectUrl } from "../components/CatAvatar";
import { formatAge } from "../lib/age";
import { japaneseMonth, renderCard } from "../lib/card";
import { sealChars } from "../lib/seal";

/** /cards/:catId/:month — ベストショットを選んでカードを作る */
export default function CardEditor() {
  const { catId = "", month = "" } = useParams();
  const cat = useLiveQuery(() => db.cats.get(catId), [catId]);
  const photos = useLiveQuery(() => photosOfMonth(catId, month), [catId, month]);
  const pick = useLiveQuery(() => db.picks.get(pickId(catId, month)), [catId, month]);

  const [caption, setCaption] = useState<string>();
  const [card, setCard] = useState<Blob>();
  const [rendering, setRendering] = useState(false);
  const cardUrl = useObjectUrl(card);

  // 選んだ写真が消えていたら未選択扱い
  const selected = photos?.find((p) => p.photo.id === pick?.photoId);
  const captionValue = caption ?? pick?.caption ?? "";

  // カードを描き直す（ひとことの入力中は少し待つ）
  useEffect(() => {
    if (!cat || !selected) {
      setCard(undefined);
      return;
    }
    let alive = true;
    const t = setTimeout(async () => {
      setRendering(true);
      try {
        const blob = await renderCard({
          photo: selected.photo.blob,
          catName: cat.name,
          ageText: formatAge(cat.birthday, selected.entry.date),
          monthLabel: japaneseMonth(month),
          seal: sealChars(cat.name, cat.sealText),
          caption: captionValue,
        });
        if (alive) setCard(blob);
      } catch (e) {
        console.error(e);
      } finally {
        if (alive) setRendering(false);
      }
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [cat, selected?.photo.id, captionValue, month]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cat || !photos) return null;
  const [y, m] = month.split("-").map(Number);
  const fileName = `${cat.name}_${y}年${m}月.jpg`;

  const share = async () => {
    if (!card) return;
    const file = new File([card], fileName, { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if ((e as DOMException).name === "AbortError") return; // 共有をキャンセルした
      }
    }
    // 共有できない環境（パソコンのブラウザなど）ではダウンロード
    const a = document.createElement("a");
    a.href = URL.createObjectURL(card);
    a.download = fileName;
    document.body.appendChild(a); // Safari などはページ内にないとファイル名が使われない
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="mt-2 flex flex-col gap-5">
      <div className="flex items-center gap-2">
        <Link to="/cards" className="text-sm text-ink/50">
          ← 月の一覧
        </Link>
      </div>
      <h1 className="text-xl font-bold">
        {cat.name}の{y}年{m}月
      </h1>

      {/* プレビュー */}
      <div className="relative mx-auto w-full max-w-sm">
        {cardUrl ? (
          <img src={cardUrl} alt="月齢カード" className={`w-full rounded-lg shadow-md transition ${rendering ? "opacity-60" : ""}`} />
        ) : (
          <div className="flex aspect-[4/5] w-full items-center justify-center rounded-lg border-2 border-dashed border-ink/20 text-sm text-ink/40">
            下の写真から1枚選んでください
          </div>
        )}
      </div>

      {/* 写真を選ぶ */}
      <section className="flex flex-col gap-2">
        <span className="text-sm font-bold">今月のベストショット</span>
        <div className="grid grid-cols-4 gap-1.5">
          {photos.map(({ photo, entry }) => (
            <PickTile
              key={photo.id}
              thumb={photo.thumb}
              day={Number(entry.date.slice(8))}
              on={photo.id === selected?.photo.id}
              onClick={() => savePick(catId, month, { photoId: photo.id })}
            />
          ))}
        </div>
      </section>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-bold">ひとこと（任意）</span>
        <input
          value={captionValue}
          onChange={(e) => setCaption(e.target.value)}
          onBlur={() => caption !== undefined && savePick(catId, month, { caption: caption.trim() })}
          maxLength={40}
          placeholder="カードの下に小さく入ります"
          className="w-full rounded-lg border border-ink/15 bg-white/60 px-3 py-2.5 text-base outline-none focus:border-shu"
        />
      </label>

      <div className="sticky bottom-0 -mx-4 bg-paper/95 px-4 py-4">
        <button
          type="button"
          onClick={share}
          disabled={!card || rendering}
          className="w-full rounded-full bg-shu py-3 font-bold text-paper disabled:opacity-40"
        >
          画像を保存・共有
        </button>
      </div>
    </div>
  );
}

function PickTile({ thumb, day, on, onClick }: { thumb: Blob; day: number; on: boolean; onClick: () => void }) {
  const url = useObjectUrl(thumb);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={`${day}日の写真`}
      className={`relative aspect-square overflow-hidden rounded-md ${on ? "ring-4 ring-kin" : ""}`}
    >
      {url && <img src={url} alt="" className="h-full w-full object-cover" />}
      <span className="absolute right-1 bottom-1 text-[10px] font-bold text-paper drop-shadow">{day}日</span>
      {on && <span className="absolute top-1 left-1 rounded bg-kin px-1 text-[10px] font-bold text-ink">選択中</span>}
    </button>
  );
}
