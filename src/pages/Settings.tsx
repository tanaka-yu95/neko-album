import { Link } from "react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import { moveCat } from "../db/cats";
import CatAvatar from "../components/CatAvatar";
import { formatAge, today } from "../lib/age";
import BackupSection from "../components/BackupSection";

export default function Settings() {
  const cats = useLiveQuery(() => db.cats.orderBy("order").toArray(), []);

  return (
    <div className="mt-4 flex flex-col gap-8">
      <section>
        <h2 className="mb-3 text-lg font-bold">うちの子</h2>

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

        <Link to="/cats/new" className="mt-3 block rounded-full border border-shu py-3 text-center font-bold text-shu">
          ＋ 猫を追加
        </Link>
      </section>

      <BackupSection />
    </div>
  );
}
