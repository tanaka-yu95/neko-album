import { useEffect, useRef, useState } from "react";
import { createBackup, readBackup, restoreBackup, type BackupSummary } from "../lib/backup";
import { formatBytes, requestPersist, storageStatus, type StorageStatus } from "../lib/storage";
import { usePref } from "../lib/prefs";
import { parseDate, today } from "../lib/age";

/** 設定画面：データの保存状況・バックアップ・復元 */
export default function BackupSection() {
  const [status, setStatus] = useState<StorageStatus>();
  const [lastBackup, setLastBackup] = usePref<string>("lastBackup", "");
  const [busy, setBusy] = useState<string>(); // 実行中の処理の説明
  const [progress, setProgress] = useState(0);
  const [pending, setPending] = useState<Awaited<ReturnType<typeof readBackup>>>();
  const [message, setMessage] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = () => storageStatus().then(setStatus);
  useEffect(() => {
    refresh();
  }, []);

  const backup = async () => {
    setMessage(undefined);
    setBusy("バックアップを作成中");
    setProgress(0);
    try {
      const { blob, fileName } = await createBackup(setProgress);
      await saveFile(blob, fileName);
      setLastBackup(today());
    } catch (e) {
      if ((e as DOMException).name !== "AbortError") setMessage(`バックアップできませんでした：${(e as Error).message}`);
    } finally {
      setBusy(undefined);
    }
  };

  const pick = async (file: File) => {
    setMessage(undefined);
    setBusy("バックアップを確認中");
    try {
      setPending(await readBackup(file));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(undefined);
    }
  };

  const restore = async () => {
    if (!pending) return;
    setBusy("復元中");
    try {
      await restoreBackup(pending);
      setPending(undefined);
      setMessage("復元しました");
      await requestPersist();
      refresh();
    } catch (e) {
      setMessage(`復元できませんでした：${(e as Error).message}`);
    } finally {
      setBusy(undefined);
    }
  };

  const daysAgo = lastBackup ? Math.round((parseDate(today()).getTime() - parseDate(lastBackup).getTime()) / 86_400_000) : undefined;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">データ</h2>

      <div className="rounded-xl bg-white/60 p-3 text-sm ring-1 ring-ink/5">
        <p>
          写真や記録は<b>この端末のブラウザの中だけ</b>に保存されています。ブラウザのデータを消したり、機種変更したりすると消えてしまうので、ときどきバックアップしてください。
        </p>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          <dt className="text-ink/50">使用量</dt>
          <dd>{formatBytes(status?.usage)}</dd>
          <dt className="text-ink/50">自動削除からの保護</dt>
          <dd>
            {status?.persisted ? (
              <span className="text-[#4d7a3a]">保護されています</span>
            ) : (
              <span className="text-shu">未保護（ホーム画面に追加すると保護されやすくなります）</span>
            )}
          </dd>
          <dt className="text-ink/50">最後のバックアップ</dt>
          <dd className={daysAgo === undefined || daysAgo > 30 ? "text-shu" : ""}>
            {daysAgo === undefined ? "まだありません" : daysAgo === 0 ? "今日" : `${daysAgo}日前（${lastBackup}）`}
          </dd>
        </dl>
      </div>

      <button
        type="button"
        onClick={backup}
        disabled={!!busy}
        className="rounded-full bg-shu py-3 font-bold text-paper disabled:opacity-40"
      >
        バックアップを作る
      </button>
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={!!busy}
        className="rounded-full border border-ink/20 py-3 disabled:opacity-40"
      >
        バックアップから戻す
      </button>
      <input
        ref={fileRef}
        type="file"
        accept=".zip,application/zip"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) pick(f);
          e.target.value = "";
        }}
      />

      {busy && (
        <p className="text-center text-sm text-ink/60">
          {busy}…{busy === "バックアップを作成中" && ` ${Math.round(progress * 100)}%`}
        </p>
      )}
      {message && <p className="text-center text-sm text-ink/70">{message}</p>}

      {pending && <RestoreConfirm summary={pending.summary} busy={!!busy} onCancel={() => setPending(undefined)} onConfirm={restore} />}
    </section>
  );
}

function RestoreConfirm(props: { summary: BackupSummary; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const s = props.summary;
  const d = new Date(s.exportedAt);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 sm:items-center">
      <div className="w-full max-w-sm rounded-2xl bg-paper p-5 shadow-xl">
        <h3 className="text-lg font-bold">このバックアップに置き換えますか？</h3>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-ink/50">作成日</dt>
          <dd>{`${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`}</dd>
          <dt className="text-ink/50">中身</dt>
          <dd>
            猫{s.cats}匹・記録{s.entries}件・写真{s.photos}枚
          </dd>
        </dl>
        <p className="mt-3 rounded-lg bg-shu/10 p-2 text-xs text-shu">
          今このアプリに入っている猫・記録・写真はすべて消え、バックアップの内容に置き換わります。元に戻せません。
        </p>
        <div className="mt-4 flex gap-3">
          <button type="button" onClick={props.onCancel} disabled={props.busy} className="flex-1 rounded-full border border-ink/20 py-2.5">
            やめる
          </button>
          <button type="button" onClick={props.onConfirm} disabled={props.busy} className="flex-1 rounded-full bg-shu py-2.5 font-bold text-paper disabled:opacity-40">
            {props.busy ? "復元中…" : "置き換える"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** iPhone などは共有シート（「ファイルに保存」で iCloud Drive などへ）、パソコンはダウンロード */
async function saveFile(blob: Blob, fileName: string) {
  const file = new File([blob], fileName, { type: "application/zip" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] });
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
