import { useCallback, useState } from "react";

/**
 * 端末に覚えておく表示設定（表示形式・選んでいる猫など）。
 * localStorage が使えない環境でも落ちないよう、読み書きは失敗しても無視する。
 */
export function usePref<T extends string>(key: string, initial: T): [T, (v: T) => void] {
  const storageKey = `neko-album:${key}`;
  const [value, setValue] = useState<T>(() => {
    try {
      return (localStorage.getItem(storageKey) as T | null) ?? initial;
    } catch {
      return initial;
    }
  });
  const set = useCallback(
    (v: T) => {
      setValue(v);
      try {
        localStorage.setItem(storageKey, v);
      } catch {
        /* 保存できなくても表示は切り替わる */
      }
    },
    [storageKey],
  );
  return [value, set];
}
