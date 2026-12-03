import { useCallback, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { App as CapApp } from "@capacitor/app";
import { isNative } from "./platform";

/** 下部タブのある、いちばん上の画面 */
export const ROOT_PATHS = ["/", "/cards"];

/** アプリ内の履歴がないとき（URL を直接開いたときなど）に戻る先 */
export function parentOf(pathname: string): string {
  if (pathname.startsWith("/cards/")) return "/cards";
  if (pathname.startsWith("/cats/")) return "/settings";
  return "/";
}

/** 前の画面へ戻る：アプリ内で来た画面があればそこへ、なければ親の画面へ */
export function useGoBack() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return useCallback(() => {
    // react-router は履歴の何番目かを history.state.idx に持っている（0 = アプリを開いた最初の画面）
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(parentOf(pathname), { replace: true });
  }, [navigate, pathname]);
}

// ---------------------------------------------------------------------------
// 重なって開く画面（写真の編集・アイコンの切り抜き・確認ダイアログ）は、
// 「戻る」でまずそれを閉じる。後から開いたものほど先に閉じる。

const overlays: { close: () => void }[] = [];

/** 開いている間、Android の「戻る」でこの画面を閉じるようにする */
export function useCloseOnBack(close: () => void, active = true) {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => {
    if (!active) return;
    const entry = { close: () => ref.current() };
    overlays.push(entry);
    return () => {
      const i = overlays.indexOf(entry);
      if (i >= 0) overlays.splice(i, 1);
    };
  }, [active]);
}

/** Android の「戻る」（ボタン・画面端からのジェスチャー）を受け取る。App で1回だけ呼ぶ */
export function useAndroidBackButton() {
  const goBack = useGoBack();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const latest = useRef({ goBack, navigate, pathname });
  latest.current = { goBack, navigate, pathname };

  useEffect(() => {
    if (!isNative) return;
    const sub = CapApp.addListener("backButton", () => {
      const { goBack, navigate, pathname } = latest.current;
      const top = overlays.at(-1);
      if (top) return top.close();
      if (pathname === "/") return CapApp.minimizeApp(); // いちばん上の画面ではアプリを閉じずに背面へ
      if (pathname === "/cards") return navigate("/", { replace: true });
      goBack();
    });
    return () => {
      sub.then((s) => s.remove());
    };
  }, []);
}
