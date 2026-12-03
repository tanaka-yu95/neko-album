import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import EntryCard from "../components/EntryCard";
import EntryGrid from "../components/EntryGrid";
import CatAvatar from "../components/CatAvatar";
import { usePref } from "../lib/prefs";

const ALL = "all";

export default function Timeline() {
  const cats = useLiveQuery(() => db.cats.orderBy("order").toArray(), []);
  const entries = useLiveQuery(async () => {
    const all = await db.entries.toArray();
    // 日付の新しい順。同じ日は後から追加したものを上に
    return all.sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
  }, []);
  const [view, setView] = usePref<"card" | "grid">("view", "card");
  const [selected, setSelected] = usePref<string>("cat", ALL);
  /** グリッドからカードに切り替えたとき、この記録までスクロールする */
  const [scrollTo, setScrollTo] = useState<string>();

  useEffect(() => {
    if (!scrollTo || view !== "card") return;
    const el = document.getElementById(`entry-${scrollTo}`);
    if (el) {
      // 固定ヘッダーの分だけずらす
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 110 });
      setScrollTo(undefined);
    }
  }, [scrollTo, view, entries]);

  if (!cats || !entries) return null;

  if (cats.length === 0) {
    return (
      <div className="mt-16 flex flex-col items-center gap-4 text-center">
        <p className="text-ink/60">
          ようこそ。
          <br />
          まずはうちの子を登録しましょう。
        </p>
        <Link to="/cats/new" className="rounded-full bg-shu px-6 py-3 font-bold text-paper">
          猫を登録する
        </Link>
      </div>
    );
  }

  const catMap = new Map(cats.map((c) => [c.id, c]));
  const chipCats = cats.filter((c) => !c.archived);
  // 選んでいた猫が消えた・非表示になったときは「すべて」に戻す
  const focusCat = selected !== ALL ? chipCats.find((c) => c.id === selected) : undefined;
  const shown = focusCat ? entries.filter((e) => e.catIds.includes(focusCat.id)) : entries;

  return (
    <>
      {/* 切り替えバー（ヘッダーの下に固定） */}
      <div className="sticky top-[calc(52px_+_env(safe-area-inset-top))] z-10 -mx-4 flex items-center gap-2 bg-paper/90 px-4 pb-3 backdrop-blur">
        {chipCats.length > 1 ? (
          <div className="flex flex-1 gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Chip on={!focusCat} onClick={() => setSelected(ALL)}>
              すべて
            </Chip>
            {chipCats.map((c) => (
              <Chip key={c.id} on={focusCat?.id === c.id} color={c.color} onClick={() => setSelected(c.id)}>
                <CatAvatar cat={c} size={24} className={`-ml-2 ${focusCat?.id === c.id ? "ring-2 ring-paper/80" : ""}`} />
                {c.name}
              </Chip>
            ))}
          </div>
        ) : (
          <div className="flex-1" />
        )}

        <div className="flex shrink-0 rounded-full bg-ink/5 p-0.5" role="group" aria-label="表示の切り替え">
          <ViewButton on={view === "card"} onClick={() => setView("card")} label="カード表示">
            <rect x="4" y="3" width="12" height="9" rx="1.5" />
            <path d="M4 15h12M4 17.5h8" />
          </ViewButton>
          <ViewButton on={view === "grid"} onClick={() => setView("grid")} label="グリッド表示">
            <rect x="3" y="3" width="6" height="6" rx="1" />
            <rect x="11" y="3" width="6" height="6" rx="1" />
            <rect x="3" y="11" width="6" height="6" rx="1" />
            <rect x="11" y="11" width="6" height="6" rx="1" />
          </ViewButton>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="mt-16 text-center text-ink/50">
          {focusCat ? `${focusCat.name}の記録はまだありません。` : "まだ記録がありません。"}
          <br />
          右下の「＋」から最初の1枚を追加しましょう。
        </p>
      ) : view === "grid" ? (
        <EntryGrid
          entries={shown}
          cats={catMap}
          focusCat={focusCat}
          onOpen={(id) => {
            setScrollTo(id);
            setView("card");
          }}
        />
      ) : (
        <div className="mt-2 flex flex-col gap-5">
          {shown.map((e) => (
            <div key={e.id} id={`entry-${e.id}`}>
              <EntryCard entry={e} cats={catMap} />
            </div>
          ))}
        </div>
      )}

      <Link
        to={focusCat ? `/new?cat=${focusCat.id}` : "/new"}
        aria-label="記録を追加"
        className="fixed right-5 bottom-[calc(76px_+_env(safe-area-inset-bottom))] z-20 flex h-14 w-14 items-center justify-center rounded-full bg-shu text-3xl text-paper shadow-lg"
      >
        ＋
      </Link>
    </>
  );
}

function Chip(props: { on: boolean; color?: string; onClick: () => void; children: ReactNode }) {
  const bg = props.color ?? "var(--color-ink)";
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-pressed={props.on}
      className={`flex shrink-0 items-center gap-1.5 rounded-full border py-1 pr-3 pl-3 text-sm whitespace-nowrap transition ${
        props.on ? "border-transparent font-bold text-paper" : "border-ink/15 bg-white/60 text-ink/70"
      }`}
      style={props.on ? { backgroundColor: bg } : undefined}
    >
      {props.children}
    </button>
  );
}

function ViewButton(props: { on: boolean; onClick: () => void; label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-label={props.label}
      aria-pressed={props.on}
      className={`rounded-full p-1.5 ${props.on ? "bg-white text-ink shadow-sm" : "text-ink/40"}`}
    >
      <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        {props.children}
      </svg>
    </button>
  );
}
