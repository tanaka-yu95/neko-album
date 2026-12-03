import { useEffect, useSyncExternalStore } from "react";
import { SystemBars, SystemBarsStyle } from "@capacitor/core";
import { isNative } from "./platform";

/** 表示設定：端末に合わせる / いつもライト / いつもダーク */
export type ThemePref = "auto" | "light" | "dark";
export type Theme = "light" | "dark";

const KEY = "neko-album:theme";
const listeners = new Set<() => void>();

function read(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "auto";
  } catch {
    return "auto";
  }
}

export function setThemePref(v: ThemePref) {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* 保存できなくても切り替えは効く */
  }
  listeners.forEach((f) => f());
}

/** 設定画面とアプリ全体で同じ値を共有する */
export function useThemePref(): ThemePref {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    read,
    () => "auto",
  );
}

const media = () => window.matchMedia?.("(prefers-color-scheme: dark)");

function useSystemDark() {
  return useSyncExternalStore(
    (f) => {
      const m = media();
      m?.addEventListener("change", f);
      return () => m?.removeEventListener("change", f);
    },
    () => !!media()?.matches,
    () => false,
  );
}

/** 表示設定と端末の設定から、今のテーマを決めて画面に反映する（App で1回呼ぶ） */
export function useApplyTheme(): Theme {
  const pref = useThemePref();
  const systemDark = useSystemDark();
  const theme: Theme = pref === "auto" ? (systemDark ? "dark" : "light") : pref;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    // ブラウザのアドレスバーなどの色
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#14120f" : "#fbf9f4");
    // Android のステータスバー・ナビゲーションバーのアイコンの色（LIGHT = 明るい背景用の暗いアイコン）
    if (isNative) {
      SystemBars.setStyle({ style: theme === "dark" ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
    }
  }, [theme]);

  return theme;
}
