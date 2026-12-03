import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router";
import { useGoBack } from "../lib/back";
import { db } from "../db/db";
import { saveCat } from "../db/cats";
import { CAT_COLORS } from "../types";
import CatAvatar from "../components/CatAvatar";
import AvatarCropper from "../components/AvatarCropper";
import { formatAge, today } from "../lib/age";
import { SEAL_MAX_CHARS, sealChars } from "../lib/seal";

/** 猫の追加（/cats/new）・編集（/cats/:id） */
export default function CatForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const goBack = useGoBack();

  const [loaded, setLoaded] = useState(!id);
  const [name, setName] = useState("");
  const [birthday, setBirthday] = useState("");
  const [color, setColor] = useState<string>(CAT_COLORS[0]);
  const [sealText, setSealText] = useState("");
  const [archived, setArchived] = useState(false);
  const [avatarId, setAvatarId] = useState<string>();
  /** Blob = 新しいアイコン / null = 外す / undefined = 変更なし */
  const [avatar, setAvatar] = useState<Blob | null>();
  const [cropFile, setCropFile] = useState<Blob>();
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // 編集時は既存の値を読み込む
  useEffect(() => {
    if (!id) return;
    db.cats.get(id).then((cat) => {
      if (!cat) return navigate("/settings", { replace: true });
      setName(cat.name);
      setBirthday(cat.birthday);
      setColor(cat.color);
      setSealText(cat.sealText ?? "");
      setArchived(cat.archived);
      setAvatarId(cat.avatarId);
      setLoaded(true);
    });
    // 読み込みは猫が変わったときだけ
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // 新規のときは、まだ使われていない色を初期値にする
  useEffect(() => {
    if (id) return;
    db.cats.toArray().then((cats) => {
      const used = new Set(cats.map((c) => c.color));
      setColor(CAT_COLORS.find((c) => !used.has(c)) ?? CAT_COLORS[0]);
    });
  }, [id]);

  const seal = sealChars(name, sealText);
  const nameError = name.trim() === "" ? "名前を入力してください" : undefined;
  const birthdayError = birthday === "" ? "誕生日を入力してください" : birthday > today() ? "未来の日付は選べません" : undefined;
  const sealError =
    name.trim() !== "" && !seal
      ? `印に入るのは${SEAL_MAX_CHARS}文字までです。「印の文字」に短い表記を入れてください`
      : undefined;
  const canSave = !nameError && !birthdayError && !sealError && !saving;

  const onSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await saveCat(id, { name: name.trim(), birthday, color, sealText, archived }, avatar);
      goBack();
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return null;

  const hasAvatar = avatar !== null && (avatar !== undefined || !!avatarId);

  return (
    <div className="mt-4 flex flex-col gap-6">
      <h1 className="font-serif text-xl font-semibold">{id ? "猫の情報を編集" : "猫を追加"}</h1>

      {/* アイコン */}
      <section className="flex flex-col items-center gap-3">
        <button type="button" onClick={() => fileRef.current?.click()} aria-label="アイコンを選ぶ">
          <CatAvatar cat={{ name: name || "?", color, avatarId }} override={avatar} size={112} ring />
        </button>
        <div className="flex gap-4 text-sm">
          <button type="button" className="text-shu" onClick={() => fileRef.current?.click()}>
            {hasAvatar ? "写真を変える" : "写真を選ぶ"}
          </button>
          {hasAvatar && (
            <button type="button" className="text-ink/50" onClick={() => setAvatar(null)}>
              外す
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setCropFile(f);
            e.target.value = ""; // 同じ写真を選び直せるように
          }}
        />
      </section>

      <Field label="名前" error={name ? nameError : undefined}>
        <input aria-label="名前" value={name} onChange={(e) => setName(e.target.value)} placeholder="例：たま" className={inputCls} />
      </Field>

      <Field
        label="誕生日"
        hint={birthday && !birthdayError ? `現在 ${formatAge(birthday, today())}。わからなければ推定でOK` : "わからなければ推定でOK"}
        error={birthday ? birthdayError : undefined}
      >
        <input aria-label="誕生日" type="date" value={birthday} max={today()} onChange={(e) => setBirthday(e.target.value)} className={inputCls} />
      </Field>

      <Field label="色" hint="アイコンがないときの背景や、目印に使います">
        <div className="flex gap-3">
          {CAT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={c}
              aria-pressed={c === color}
              className="h-9 w-9 rounded-full"
              style={{
                backgroundColor: c,
                boxShadow: c === color ? `0 0 0 3px var(--color-paper), 0 0 0 5px ${c}` : undefined,
              }}
            />
          ))}
        </div>
      </Field>

      <Field
        label="印の文字（任意）"
        hint={seal ? `月齢カードのハンコ：「${seal.join("")}」` : "空欄なら名前を使います"}
        error={sealError}
      >
        <input
          aria-label="印の文字"
          value={sealText}
          onChange={(e) => setSealText(e.target.value)}
          placeholder={name || "空欄なら名前が入ります"}
          className={inputCls}
        />
      </Field>

      {id && (
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} className="h-5 w-5 accent-shu" />
          切り替えに表示しない（記録は残ります）
        </label>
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
          保存
        </button>
      </div>

      {cropFile && (
        <AvatarCropper
          file={cropFile}
          onCancel={() => setCropFile(undefined)}
          onDone={(blob) => {
            setAvatar(blob);
            setCropFile(undefined);
          }}
        />
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-ink/15 bg-surface/70 px-3 py-2.5 text-base outline-none focus:border-shu";

function Field(props: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-bold">{props.label}</span>
      {props.children}
      {props.error ? (
        <span className="text-xs text-shu">{props.error}</span>
      ) : (
        props.hint && <span className="text-xs text-ink/50">{props.hint}</span>
      )}
    </div>
  );
}
