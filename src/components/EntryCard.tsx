import { useState } from "react";
import { Link } from "react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import type { Cat, Entry, Photo } from "../types";
import CatAvatar, { CatAvatarStack, useObjectUrl } from "./CatAvatar";
import { formatAge, parseDate } from "../lib/age";

/** タイムラインのカード（写真は横スワイプ） */
export default function EntryCard({ entry, cats }: { entry: Entry; cats: Map<string, Cat> }) {
  const photos = useLiveQuery(
    async () => (await db.photos.bulkGet(entry.photoIds)).filter((p): p is Photo => !!p),
    [entry.photoIds.join(",")],
  );
  const [page, setPage] = useState(0);
  const entryCats = entry.catIds.flatMap((id) => cats.get(id) ?? []);

  return (
    <article className="overflow-hidden rounded-2xl bg-white/70 shadow-sm ring-1 ring-ink/5">
      {/* 写真の読み込み前から枠の高さを確保しておく（スクロール位置がずれないように） */}
      {entry.photoIds.length > 0 && !photos?.length && <div className="aspect-[4/5] w-full bg-ink/5" />}
      {photos && photos.length > 0 && (
        <div className="relative">
          <div
            className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            onScroll={(e) => {
              const el = e.currentTarget;
              setPage(Math.round(el.scrollLeft / el.clientWidth));
            }}
          >
            {photos.map((p) => (
              <PhotoSlide key={p.id} photo={p} />
            ))}
          </div>
          {photos.length > 1 && (
            <>
              <span className="absolute top-2 right-2 rounded-full bg-ink/60 px-2 py-0.5 text-xs text-paper">
                {page + 1}/{photos.length}
              </span>
              <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1">
                {photos.map((p, i) => (
                  <span key={p.id} className={`h-1.5 w-1.5 rounded-full ${i === page ? "bg-paper" : "bg-paper/50"}`} />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <Link to={`/entry/${entry.id}`} className="block px-4 py-3">
        <div className="flex items-center gap-2">
          {entryCats.length > 1 ? <CatAvatarStack cats={entryCats} size={26} /> : entryCats[0] && <CatAvatar cat={entryCats[0]} size={26} />}
          <time className="font-bold">{formatDate(entry.date)}</time>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink/50">
          {entryCats.map((c) => (
            <span key={c.id}>
              {c.name} {formatAge(c.birthday, entry.date)}
            </span>
          ))}
        </div>
        {entry.memo && <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">{entry.memo}</p>}
      </Link>
    </article>
  );
}

function PhotoSlide({ photo }: { photo: Photo }) {
  const url = useObjectUrl(photo.blob);
  return (
    <div className="aspect-[4/5] w-full shrink-0 snap-center bg-ink/5">
      {url && <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />}
    </div>
  );
}

const WEEK = "日月火水木金土";
function formatDate(date: string) {
  const d = parseDate(date);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
}
