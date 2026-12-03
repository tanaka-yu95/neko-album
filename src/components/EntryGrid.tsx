import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import type { Cat, Entry } from "../types";
import { CatAvatarStack, useObjectUrl } from "./CatAvatar";
import { formatAge } from "../lib/age";

const MONTH = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];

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
    <div className="mt-5 flex flex-col gap-9">
      {months.map(({ month, items }) => {
        const [y, m] = month.split("-").map(Number);
        // 絞り込み中は、その月の最後の記録の日の月齢を出す
        const lastDay = items[0].date;
        return (
          <section key={month}>
            <h2 className="mb-3 flex items-baseline gap-3">
              <span className="font-latin text-[15px] font-semibold tracking-[0.3em]">{MONTH[m - 1]}</span>
              <span className="font-latin text-[15px] text-ink/55">{y}</span>
              {focusCat && <span className="text-[11px] text-ink/55">{formatAge(focusCat.birthday, lastDay)}</span>}
              <span className="h-px flex-1 self-center bg-line" />
              <span className="text-[11px] text-ink/55">{items.length}件</span>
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
  const day = String(Number(entry.date.slice(8))).padStart(2, "0");
  const more = entry.photoIds.length - 1;

  return (
    <button
      type="button"
      onClick={() => onOpen(entry.id)}
      className="relative aspect-square overflow-hidden bg-ink/5 text-left"
      aria-label={`${entry.date}の記録`}
    >
      {entry.photoIds.length > 0 ? (
        <>
          {url && <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />}
          <span className="absolute bottom-1 left-1.5 font-latin text-[18px] leading-none font-medium text-white drop-shadow">{day}</span>
          {more > 0 && <span className="absolute top-1.5 right-1.5 font-latin text-[13px] leading-none text-white drop-shadow">+{more}</span>}
        </>
      ) : (
        // 写真なしの記録：和紙色のマスに、差し色の日付とひとこと
        <div className="flex h-full w-full flex-col justify-between bg-surface2 p-2">
          <span className="font-latin text-[22px] leading-none font-medium text-shu">{day}</span>
          <span className="line-clamp-3 text-[10px] leading-[1.5] text-ink/80">{entry.memo}</span>
        </div>
      )}

      {showCats && cats.length > 0 && (
        <span className="absolute right-1 bottom-1">
          <CatAvatarStack cats={cats} size={16} />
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
