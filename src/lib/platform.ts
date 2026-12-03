import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

/** Android アプリとして動いているか（ブラウザ・PWA なら false） */
export const isNative = Capacitor.isNativePlatform();

const SHARE_DIR = "share";

/**
 * 画像やバックアップを端末に渡す。
 * - Android アプリ：一時フォルダに書き出して、共有メニュー（Google ドライブ・LINE・フォトなど）を開く
 * - iPhone などのブラウザ：共有シート
 * - パソコンのブラウザ：ダウンロード
 * ユーザーが共有をキャンセルしたときは何もしない（エラーにしない）。
 */
export async function shareFile(blob: Blob, fileName: string, title?: string): Promise<void> {
  try {
    if (isNative) {
      // 前回の共有で作った一時ファイルを片付ける
      await Filesystem.rmdir({ path: SHARE_DIR, directory: Directory.Cache, recursive: true }).catch(() => {});
      const path = `${SHARE_DIR}/${fileName}`;
      await writeBlob(path, blob);
      const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
      await Share.share({ files: [uri], title, dialogTitle: title });
      return;
    }

    const file = new File([blob], fileName, { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a); // Safari などはページ内にないとファイル名が使われない
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch (e) {
    if (isCancel(e)) return;
    throw e;
  }
}

function isCancel(e: unknown) {
  const err = e as { name?: string; message?: string };
  return err?.name === "AbortError" || /cancel/i.test(err?.message ?? "");
}

/**
 * Blob をアプリの一時フォルダに書き出す。
 * ネイティブには Base64 の文字列でしか渡せないので、大きなバックアップでもメモリがあふれないよう分割して追記する。
 */
async function writeBlob(path: string, blob: Blob) {
  const CHUNK = 3 * 1024 * 1024; // 3 の倍数で区切ると、Base64 をつなげても壊れない
  let offset = 0;
  do {
    const data = await toBase64(blob.slice(offset, offset + CHUNK));
    if (offset === 0) await Filesystem.writeFile({ path, data, directory: Directory.Cache, recursive: true });
    else await Filesystem.appendFile({ path, data, directory: Directory.Cache });
    offset += CHUNK;
  } while (offset < blob.size);
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
