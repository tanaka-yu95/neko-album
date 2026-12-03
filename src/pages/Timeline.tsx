import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import EntryCard from "../components/EntryCard";
import EntryGrid from "../components/EntryGrid";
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
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120 });
      setScrollTo(undefined);
    }
  }, [scrollTo, view, entries]);

  if (!cats || !entries) return null;

  if (cats.length === 0) {
    return (
      <div className="mt-16 flex flex-col items-center gap-4 text-center">
        <p className="font-latin text-sm tracking-[0.3em] text-ink/50">WELCOME</p>
        <p className="font-serif leading-relaxed text-ink/70">
          ようこそ。
          <br />
          まずはうちの子を登録しましょう。
        </p>
        <Link to="/cats/new" className="mt-2 rounded-full bg-ink px-7 py-3 text-sm tracking-[0.08em] text-paper">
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
      {/* 切り替えバー（ヘッダーの下に固定）：猫の名前のタブと、表示の切り替え */}
      <div className="sticky top-[calc(68px_+_env(safe-area-inset-top))] z-10 -mx-5 flex items-center gap-3 border-b border-line bg-paper/90 px-5 backdrop-blur">
        {chipCats.length > 1 ? (
          <div className="flex flex-1 gap-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="猫の切り替え">
            <Tab on={!focusCat} onClick={() => setSelected(ALL)}>
              すべて
            </Tab>
            {chipCats.map((c) => (
              <Tab key={c.id} on={focusCat?.id === c.id} onClick={() => setSelected(c.id)}>
                {c.name}
              </Tab>
            ))}
          </div>
        ) : (
          <div className="flex-1 py-3 text-sm text-ink/55">{chipCats[0]?.name}</div>
        )}

        <div className="flex shrink-0" role="group" aria-label="表示の切り替え">
          <ViewButton on={view === "card"} onClick={() => setView("card")} label="カード表示">
            <rect x="4" y="3" width="12" height="9" rx="1" />
            <path d="M4 15h12M4 17.5h8" />
          </ViewButton>
          <ViewButton on={view === "grid"} onClick={() => setView("grid")} label="グリッド表示">
            <rect x="3" y="3" width="6" height="6" />
            <rect x="11" y="3" width="6" height="6" />
            <rect x="3" y="11" width="6" height="6" />
            <rect x="11" y="11" width="6" height="6" />
          </ViewButton>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="mt-16 text-center font-serif leading-relaxed text-ink/55">
          {focusCat ? `${focusCat.name}の記録はまだありません。` : "まだ記録がありません。"}
          <br />
          「記録する」から最初の1枚を追加しましょう。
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
        <div className="flex flex-col gap-10">
          {shown.map((e) => (
            <div key={e.id} id={`entry-${e.id}`}>
              <EntryCard entry={e} cats={catMap} />
            </div>
          ))}
        </div>
      )}

      <Link
        to={focusCat ? `/new?cat=${focusCat.id}` : "/new"}
        className="fixed right-5 bottom-[calc(84px_+_env(safe-area-inset-bottom))] z-20 flex h-12 items-center gap-2 rounded-full bg-ink px-5 text-[13px] tracking-[0.08em] text-paper shadow-[0_6px_18px_rgba(0,0,0,0.22)]"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        記録する
      </Link>
    </>
  );
}

function Tab(props: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      onClick={props.onClick}
      aria-selected={props.on}
      className={`-mb-px shrink-0 border-b-2 py-3 text-[13px] whitespace-nowrap transition ${
        props.on ? "border-shu font-medium text-ink" : "border-transparent text-ink/55"
      }`}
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
      className={`flex h-11 w-9 items-center justify-center ${props.on ? "text-ink" : "text-ink/35"}`}
    >
      <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
        {props.children}
      </svg>
    </button>
  );
}
