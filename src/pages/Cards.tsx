import { Link } from "react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import { addMonth, monthEnd, pickId } from "../db/picks";
import CatAvatar, { useObjectUrl } from "../components/CatAvatar";
import { formatAge, today } from "../lib/age";
import { usePref } from "../lib/prefs";
import { japaneseMonth } from "../lib/card";

/** 月齢カード：猫を選んで、月ごとのベストショット一覧 */
export default function Cards() {
  const cats = useLiveQuery(() => db.cats.orderBy("order").toArray(), []);
  const [selected, setSelected] = usePref<string>("cardCat", "");
  const active = cats?.filter((c) => !c.archived) ?? [];
  const cat = active.find((c) => c.id === selected) ?? active[0];

  const rows = useLiveQuery(async () => {
    if (!cat) return [];
    const entries = (await db.entries.toArray()).filter((e) => e.catIds.includes(cat.id));
    if (entries.length === 0) return [];
    // 最初の記録の月から今月まで（新しい順）
    const first = entries.reduce((m, e) => (e.date < m ? e.date : m), entries[0].date).slice(0, 7);
    const now = today().slice(0, 7);
    const months: string[] = [];
    for (let m = now; m >= first; m = addMonth(m, -1)) months.push(m);

    return Promise.all(
      months.map(async (month) => {
        const inMonth = entries.filter((e) => e.date.startsWith(month));
        const photoCount = inMonth.reduce((n, e) => n + e.photoIds.length, 0);
        const pick = await db.picks.get(pickId(cat.id, month));
        const photo = pick?.photoId ? await db.photos.get(pick.photoId) : undefined;
        const pickEntry = photo ? await db.entries.get(photo.entryId) : undefined;
        // 選んだ写真が消えていたら未選択扱い
        const valid = !!photo && !!pickEntry?.catIds.includes(cat.id);
        const ageDate = valid ? pickEntry!.date : month === now ? today() : monthEnd(month);
        return { month, photoCount, thumb: valid ? photo!.thumb : undefined, age: formatAge(cat.birthday, ageDate) };
      }),
    );
  }, [cat?.id, cat?.birthday]);

  if (!cats) return null;
  if (active.length === 0) {
    return <p className="mt-16 text-center text-ink/50">設定から猫を登録すると、月齢カードを作れます。</p>;
  }

  return (
    <div className="mt-2 flex flex-col gap-4">
      {active.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {active.map((c) => {
            const on = c.id === cat?.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelected(c.id)}
                aria-pressed={on}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border py-1 pr-3 pl-1 text-sm whitespace-nowrap ${
                  on ? "border-transparent font-bold text-white" : "border-ink/15 bg-surface/70 text-ink/70"
                }`}
                style={on ? { backgroundColor: c.color } : undefined}
              >
                <CatAvatar cat={c} size={24} className={on ? "ring-2 ring-paper/80" : ""} />
                {c.name}
              </button>
            );
          })}
        </div>
      )}

      <p className="text-sm text-ink/60">毎月1枚ベストショットを選ぶと、和柄の月齢カードになります。</p>

      {rows && rows.length === 0 && (
        <p className="mt-8 text-center text-ink/50">{cat?.name}の記録がまだありません。</p>
      )}

      <ul className="flex flex-col gap-2">
        {rows?.map((r) => (
          <li key={r.month}>
            {r.photoCount === 0 ? (
              <div className="flex items-center gap-3 rounded-xl bg-surface/50 p-2 opacity-60">
                <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-ink/5 text-[10px] text-ink/40">写真なし</div>
                <MonthLabel month={r.month} age={r.age} />
              </div>
            ) : (
              <Link to={`/cards/${cat!.id}/${r.month}`} className="flex items-center gap-3 rounded-xl bg-surface p-2 shadow-sm ring-1 ring-ink/5">
                <Thumb blob={r.thumb} />
                <MonthLabel month={r.month} age={r.age} />
                <span className="ml-auto pr-2 text-right text-xs">
                  {r.thumb ? <span className="font-bold text-shu">カードを見る</span> : <span className="text-ink/50">{r.photoCount}枚から選ぶ</span>}
                </span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function MonthLabel({ month, age }: { month: string; age: string }) {
  const [y, m] = month.split("-").map(Number);
  return (
    <div>
      <div className="font-bold">
        {y}年{m}月 <span className="ml-1 text-sm font-bold text-shu">{age}</span>
      </div>
      <div className="text-xs text-ink/40">{japaneseMonth(month)}</div>
    </div>
  );
}

function Thumb({ blob }: { blob?: Blob }) {
  const url = useObjectUrl(blob);
  return url ? (
    <img src={url} alt="" className="h-16 w-16 rounded-lg object-cover ring-2 ring-kin" />
  ) : (
    <div className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-dashed border-ink/20 text-[10px] text-ink/40">未選択</div>
  );
}
