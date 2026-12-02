/**
 * ブラウザに「このサイトのデータを自動で消さないで」と頼む。
 * 許可されるかはブラウザ次第（ホーム画面に追加した PWA だと通りやすい）。
 */
export async function requestPersist(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export type StorageStatus = { persisted: boolean; usage?: number; quota?: number };

export async function storageStatus(): Promise<StorageStatus> {
  try {
    const persisted = (await navigator.storage?.persisted?.()) ?? false;
    const est = await navigator.storage?.estimate?.();
    return { persisted, usage: est?.usage, quota: est?.quota };
  } catch {
    return { persisted: false };
  }
}

export function formatBytes(n?: number) {
  if (n === undefined) return "-";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))}KB`;
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(1)}MB`;
  return `${(n / 1024 ** 3).toFixed(2)}GB`;
}
