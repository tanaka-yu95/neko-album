import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import type { Cat, Entry } from "../types";
import CatAvatar, { CatAvatarStack, useObjectUrl } from "./CatAvatar";
import { formatAge, parseDate } from "../lib/age";

type Props = {
  entries: Entry[];
  cats: Map<string, Cat>;
  /** 絞り込み中の猫（「すべて」なら undefined） */
  focusCat?: Cat;
  onOpen: (entryId: string) => void;
};

/** 月ごとに見出しを入れた3列グリッド */
export default function EntryGrid({ entries, cats, focusCat, onOpen }: Props) {
  const months = groupByMonth(entries);

  return (
    <div className="mt-2 flex flex-col gap-6">
      {months.map(({ month, items }) => {
        const [y, m] = month.split("-").map(Number);
        // 絞り込み中は、その月の最後の日時点の月齢を出す
        const lastDay = items[0].date;
        return (
          <section key={month}>
            <h2 className="mb-2 flex items-baseline gap-2">
              <span className="text-lg font-bold">
                {y}年{m}月
              </span>
              {focusCat && <span className="text-xs text-ink/50">{formatAge(focusCat.birthday, lastDay)}</span>}
              <span className="ml-auto text-xs text-ink/40">{items.length}件</span>
            </h2>
            <div className="grid grid-cols-3 gap-1">
              {items.map((e) => (
                <Tile key={e.id} entry={e} cats={e.catIds.flatMap((id) => cats.get(id) ?? [])} showCats={!focusCat} onOpen={onOpen} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Tile({ entry, cats, showCats, onOpen }: { entry: Entry; cats: Cat[]; showCats: boolean; onOpen: (id: string) => void }) {
  const cover = useLiveQuery(() => (entry.photoIds[0] ? db.photos.get(entry.photoIds[0]) : undefined), [entry.photoIds[0]]);
  const url = useObjectUrl(cover?.thumb);
  const d = parseDate(entry.date);
  const more = entry.photoIds.length - 1;

  return (
    <button
      type="button"
      onClick={() => onOpen(entry.id)}
      className="relative aspect-square overflow-hidden rounded-md bg-ink/5 text-left"
      aria-label={`${entry.date}の記録`}
    >
      {entry.photoIds.length > 0 ? (
        url && <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        // 写真なしの記録：和紙色のマスに日付とひとこと
        <div className="flex h-full w-full flex-col gap-1 bg-[#ece4d4] p-2">
          <span className="text-xs font-bold text-shu">{d.getDate()}日</span>
          <span className="line-clamp-4 text-[11px] leading-snug text-ink/70">{entry.memo}</span>
        </div>
      )}

      {more > 0 && (
        <span className="absolute top-1 right-1 rounded bg-ink/60 px-1 text-[10px] font-bold text-paper">+{more}</span>
      )}
      {entry.photoIds.length > 0 && (
        <span className="absolute right-1 bottom-1 text-[10px] font-bold text-paper drop-shadow">{d.getDate()}日</span>
      )}
      {showCats && cats.length > 0 && (
        <span className="absolute bottom-1 left-1">
          {cats.length > 1 ? <CatAvatarStack cats={cats} size={18} /> : <CatAvatar cat={cats[0]} size={18} className="ring-2 ring-paper" />}
        </span>
      )}
    </button>
  );
}

/** 新しい順に並んだ記録を、月ごとにまとめる */
function groupByMonth(entries: Entry[]) {
  const out: { month: string; items: Entry[] }[] = [];
  for (const e of entries) {
    const month = e.date.slice(0, 7);
    const last = out.at(-1);
    if (last?.month === month) last.items.push(e);
    else out.push({ month, items: [e] });
  }
  return out;
}
