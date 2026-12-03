import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useGoBack } from "../lib/back";
import { useLiveQuery } from "dexie-react-hooks";
import { db, newId } from "../db/db";
import { deleteEntry, prepareOriginal, saveEntry, type PhotoDraft } from "../db/entries";
import { MAX_PHOTOS_PER_ENTRY } from "../types";
import { formatAge, today } from "../lib/age";
import CatAvatar from "../components/CatAvatar";
import PhotoSheet, { DraftImage } from "../components/PhotoSheet";

/** 画面内で扱う写真（key は並べ替え・React 用） */
type Draft = PhotoDraft & { key: string };

/** 記録の追加（/new）・編集（/entry/:id） */
export default function EntryEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const goBack = useGoBack();
  const [search] = useSearchParams();

  const allCats = useLiveQuery(() => db.cats.orderBy("order").toArray(), []);
  const [loaded, setLoaded] = useState(!id);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [date, setDate] = useState(today());
  const [catIds, setCatIds] = useState<string[]>([]);
  const [memo, setMemo] = useState("");
  const [loading, setLoading] = useState(0); // 読み込み中の写真の枚数
  const [openKey, setOpenKey] = useState<string>();
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // 編集時：記録と写真を読み込む
  useEffect(() => {
    if (!id) return;
    let alive = true;
    (async () => {
      const e = await db.entries.get(id);
      if (!e) return navigate("/", { replace: true });
      const photos = await db.photos.bulkGet(e.photoIds);
      if (!alive) return;
      setDrafts(
        photos.flatMap((p) => (p ? [{ key: p.id, id: p.id, original: p.original, blackCat: p.blackCat, changed: false }] : [])),
      );
      setDate(e.date);
      setCatIds(e.catIds);
      setMemo(e.memo);
      setLoaded(true);
    })();
    return () => {
      alive = false;
    };
    // 読み込みは記録が変わったときだけ（navigate を依存に入れると再読み込みで編集内容が消えることがある）
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // 新規時：タイムラインで絞り込んでいた猫、または猫が1匹だけならその子を最初から選んでおく
  const presetCat = search.get("cat");
  useEffect(() => {
    if (id || !allCats) return;
    const active = allCats.filter((c) => !c.archived);
    const preset = active.find((c) => c.id === presetCat) ?? (active.length === 1 ? active[0] : undefined);
    if (preset) setCatIds((ids) => (ids.length ? ids : [preset.id]));
  }, [id, allCats, presetCat]);

  // 非表示の猫は、この記録にすでに入っている場合だけ候補に出す
  const cats = allCats?.filter((c) => !c.archived || catIds.includes(c.id)) ?? [];

  const addFiles = async (files: FileList) => {
    const room = MAX_PHOTOS_PER_ENTRY - drafts.length - loading;
    const list = [...files].slice(0, Math.max(0, room));
    if (files.length > list.length) alert(`写真は1つの記録に${MAX_PHOTOS_PER_ENTRY}枚までです`);
    setLoading((n) => n + list.length);
    for (const f of list) {
      try {
        const original = await prepareOriginal(f);
        setDrafts((ds) => [...ds, { key: newId(), original, blackCat: 0, changed: true }]);
      } catch {
        alert(`「${f.name}」を読み込めませんでした`);
      } finally {
        setLoading((n) => n - 1);
      }
    }
  };

  const updateDraft = (key: string, patch: Partial<Draft>) =>
    setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, ...patch, changed: true } : d)));
  const moveDraft = (key: string, dir: -1 | 1) =>
    setDrafts((ds) => {
      const i = ds.findIndex((d) => d.key === key);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= ds.length) return ds;
      const next = [...ds];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const removeDraft = (key: string) => {
    setDrafts((ds) => ds.filter((d) => d.key !== key));
    setOpenKey(undefined);
  };

  const toggleCat = (cid: string) =>
    setCatIds((ids) => (ids.includes(cid) ? ids.filter((x) => x !== cid) : [...ids, cid]));

  const empty = drafts.length === 0 && memo.trim() === "";
  const canSave = catIds.length > 0 && !empty && loading === 0 && !saving && date !== "";

  const onSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      // 猫の並び順に合わせて保存（表示順がそろうように）
      const ordered = cats.filter((c) => catIds.includes(c.id)).map((c) => c.id);
      await saveEntry(id, { date, catIds: ordered, memo }, drafts);
      goBack();
    } catch (e) {
      console.error(e);
      alert("保存できませんでした");
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!id || !confirm("この記録を削除しますか？写真も一緒に消えます。")) return;
    await deleteEntry(id);
    goBack();
  };

  if (!loaded || !allCats) return null;
  const open = drafts.find((d) => d.key === openKey);

  return (
    <div className="mt-4 flex flex-col gap-6">
      <h1 className="font-serif text-xl font-semibold">{id ? "記録を編集" : "記録を追加"}</h1>

      {/* 写真 */}
      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-bold">写真</span>
          <span className="text-xs text-ink/50">
            {drafts.length}/{MAX_PHOTOS_PER_ENTRY}枚・タップで補正や並べ替え
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {drafts.map((d, i) => (
            <button
              key={d.key}
              type="button"
              onClick={() => setOpenKey(d.key)}
              className="relative aspect-square overflow-hidden rounded-lg bg-ink/5"
              aria-label={`写真${i + 1}を編集`}
            >
              <DraftImage draft={d} className="h-full w-full object-cover" />
              {i === 0 && <span className="absolute top-1 left-1 rounded bg-black/60 px-1.5 text-[10px] text-white">表紙</span>}
              {d.blackCat > 0 && (
                <span className="absolute right-1 bottom-1 rounded bg-kin px-1.5 text-[10px] font-bold text-[#1f1d1b]">黒猫補正</span>
              )}
            </button>
          ))}
          {Array.from({ length: loading }, (_, i) => (
            <div key={`loading-${i}`} className="flex aspect-square animate-pulse items-center justify-center rounded-lg bg-ink/10 text-xs text-ink/50">
              読み込み中
            </div>
          ))}
          {drafts.length + loading < MAX_PHOTOS_PER_ENTRY && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-ink/20 text-ink/50"
            >
              <span className="text-2xl">＋</span>
              <span className="text-xs">写真を追加</span>
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </section>

      {/* 日付 */}
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-bold">日付</span>
        <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} className={inputCls} />
      </label>

      {/* 写っている猫 */}
      <section className="flex flex-col gap-2">
        <span className="text-sm font-bold">写っている猫</span>
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => {
            const on = catIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleCat(c.id)}
                aria-pressed={on}
                className={`flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm transition ${
                  on ? "border-transparent text-white" : "border-ink/15 bg-surface/70 text-ink/60"
                }`}
                style={on ? { backgroundColor: c.color } : undefined}
              >
                <CatAvatar cat={c} size={28} className={on ? "" : "opacity-60"} />
                {c.name}
                {date && <span className={`text-xs ${on ? "text-white/80" : "text-ink/40"}`}>{formatAge(c.birthday, date)}</span>}
              </button>
            );
          })}
        </div>
        {catIds.length === 0 && <span className="text-xs text-shu">1匹以上選んでください</span>}
      </section>

      {/* メモ */}
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-bold">ひとこと</span>
        <textarea
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          rows={3}
          placeholder="今日のようす"
          className={`${inputCls} resize-none`}
        />
      </label>

      {id && (
        <button type="button" onClick={onDelete} className="self-start text-sm text-shu/80 underline">
          この記録を削除
        </button>
      )}

      <div className="sticky bottom-0 -mx-4 flex gap-3 bg-paper/95 px-4 py-4">
        <button type="button" onClick={goBack} className="flex-1 rounded-full border border-ink/20 py-3">
          キャンセル
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={!canSave}
          className="flex-[2] rounded-full bg-ink py-3 font-medium tracking-[0.06em] text-paper disabled:opacity-40"
        >
          {saving ? "保存中…" : "保存"}
        </button>
      </div>

      {open && (
        <PhotoSheet
          draft={open}
          index={drafts.indexOf(open)}
          total={drafts.length}
          onChange={(patch) => updateDraft(open.key, patch)}
          onMove={(dir) => moveDraft(open.key, dir)}
          onRemove={() => removeDraft(open.key)}
          onClose={() => setOpenKey(undefined)}
        />
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-ink/15 bg-surface/70 px-3 py-2.5 text-base outline-none focus:border-shu";
