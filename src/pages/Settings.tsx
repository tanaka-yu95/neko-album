import { Link } from "react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import { moveCat } from "../db/cats";
import CatAvatar from "../components/CatAvatar";
import { formatAge, today } from "../lib/age";
import BackupSection from "../components/BackupSection";
import { setThemePref, useThemePref, type ThemePref } from "../lib/theme";

export default function Settings() {
  const cats = useLiveQuery(() => db.cats.orderBy("order").toArray(), []);
  const theme = useThemePref();

  return (
    <div className="mt-4 flex flex-col gap-8">
      <section>
        <h2 className="mb-3 font-serif text-lg font-semibold">うちの子</h2>

        {cats?.length === 0 && <p className="mb-3 text-sm text-ink/50">まだ登録されていません。</p>}

        <ul className="flex flex-col divide-y divide-ink/10">
          {cats?.map((cat, i, all) => (
            <li key={cat.id} className="flex items-center gap-3 py-3">
              <Link to={`/cats/${cat.id}`} className="flex flex-1 items-center gap-3">
                <CatAvatar cat={cat} size={48} />
                <div className={cat.archived ? "opacity-40" : ""}>
                  <div className="font-bold">{cat.name}</div>
                  <div className="text-xs text-ink/50">
                    {formatAge(cat.birthday, today())}
                    {cat.archived && "・非表示"}
                  </div>
                </div>
              </Link>
              <div className="flex flex-col text-ink/40">
                <button onClick={() => moveCat(cat.id, -1)} disabled={i === 0} className="px-2 disabled:opacity-20" aria-label="上へ">
                  ▲
                </button>
                <button
                  onClick={() => moveCat(cat.id, 1)}
                  disabled={i === all.length - 1}
                  className="px-2 disabled:opacity-20"
                  aria-label="下へ"
                >
                  ▼
                </button>
              </div>
            </li>
          ))}
        </ul>

        <Link to="/cats/new" className="mt-3 block rounded-full border border-ink/20 py-3 text-center text-sm tracking-[0.06em]">
          ＋ 猫を追加
        </Link>
      </section>

      <section>
        <h2 className="mb-3 font-serif text-lg font-semibold">表示</h2>
        <div className="grid grid-cols-3 rounded-full border border-ink/15 p-1" role="radiogroup" aria-label="テーマ">
          {THEMES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={theme === t.value}
              onClick={() => setThemePref(t.value)}
              className={`rounded-full py-2 text-sm transition ${theme === t.value ? "bg-ink text-paper" : "text-ink/60"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink/55">「自動」は端末のライト・ダークの設定に合わせます。</p>
      </section>

      <BackupSection />
    </div>
  );
}

const THEMES: { value: ThemePref; label: string }[] = [
  { value: "auto", label: "自動" },
  { value: "light", label: "ライト" },
  { value: "dark", label: "ダーク" },
];
