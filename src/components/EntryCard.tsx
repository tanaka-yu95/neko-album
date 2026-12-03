import { useState } from "react";
import { Link } from "react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import type { Cat, Entry, Photo } from "../types";
import { useObjectUrl } from "./CatAvatar";
import { formatAge, parseDate } from "../lib/age";

const MONTH = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAY = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/** タイムラインのカード：写真を画面幅いっぱいに、日付を大きな数字で重ねる（写真は横スワイプ） */
export default function EntryCard({ entry, cats }: { entry: Entry; cats: Map<string, Cat> }) {
  const photos = useLiveQuery(
    async () => (await db.photos.bulkGet(entry.photoIds)).filter((p): p is Photo => !!p),
    [entry.photoIds.join(",")],
  );
  const [page, setPage] = useState(0);
  const entryCats = entry.catIds.flatMap((id) => cats.get(id) ?? []);
  const d = parseDate(entry.date);
  const day = String(d.getDate()).padStart(2, "0");
  const stamp = `${MONTH[d.getMonth()]} · ${DAY[d.getDay()]}`;
  const ages = entryCats.map((c) => `${c.name}　${formatAge(c.birthday, entry.date)}`).join("・");
  const dateLabel = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;

  // 写真のない記録：和紙色の面に、差し色の日付とひとこと
  if (entry.photoIds.length === 0) {
    return (
      <Link to={`/entry/${entry.id}`} aria-label={`${dateLabel}の記録を編集`} className="flex gap-5 bg-surface2 px-5 py-5">
        <span className="font-latin text-[44px] leading-[0.9] font-medium text-shu">{day}</span>
        <span className="flex min-w-0 flex-col gap-1.5 pt-0.5">
          <span className="font-latin text-[13px] tracking-[0.25em] text-ink/55">{stamp}</span>
          {entry.memo && <span className="font-serif text-[15px] leading-[1.9] whitespace-pre-wrap">{entry.memo}</span>}
          <span className="text-[11px] text-ink/55">{ages}</span>
        </span>
      </Link>
    );
  }

  return (
    <article>
      <div className="relative -mx-5">
        {/* 読み込み前から枠の高さを確保（スクロール位置がずれないように） */}
        <div
          className="flex aspect-square snap-x snap-mandatory overflow-x-auto bg-ink/5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={(e) => {
            const el = e.currentTarget;
            setPage(Math.round(el.scrollLeft / el.clientWidth));
          }}
        >
          {photos?.map((p) => <PhotoSlide key={p.id} photo={p} />)}
        </div>

        {/* 日付を写真の下側に重ねる（文字が読めるよう下だけ暗くする） */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="pointer-events-none absolute bottom-5 left-5 flex items-end gap-3 text-white">
          <span className="font-latin text-[76px] leading-[0.78] font-medium">{day}</span>
          <span className="flex flex-col gap-0.5 pb-0.5">
            <span className="font-latin text-[14px] tracking-[0.25em]">{stamp}</span>
            <span className="text-[11px] opacity-90">{ages}</span>
          </span>
        </div>
        {entry.photoIds.length > 1 && (
          <span className="pointer-events-none absolute top-4 right-5 font-latin text-[15px] tracking-[0.1em] text-white drop-shadow">
            {page + 1} — {entry.photoIds.length}
          </span>
        )}
      </div>

      <Link to={`/entry/${entry.id}`} aria-label={`${dateLabel}の記録を編集`} className="block pt-4">
        {entry.memo ? (
          <p className="font-serif text-[15px] leading-[1.9] whitespace-pre-wrap">{entry.memo}</p>
        ) : (
          <p className="text-xs text-ink/45">ひとことを書く</p>
        )}
      </Link>
    </article>
  );
}

function PhotoSlide({ photo }: { photo: Photo }) {
  const url = useObjectUrl(photo.blob);
  return (
    <div className="h-full w-full shrink-0 snap-center">
      {url && <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />}
    </div>
  );
}
