import { useEffect } from "react";
import { Routes, Route, Link, useLocation } from "react-router";
import { requestPersist } from "./lib/storage";
import { useApplyTheme } from "./lib/theme";
import { ROOT_PATHS, useAndroidBackButton, useGoBack } from "./lib/back";
import Timeline from "./pages/Timeline";
import EntryEditor from "./pages/EntryEditor";
import Settings from "./pages/Settings";
import CatForm from "./pages/CatForm";
import Cards from "./pages/Cards";
import CardEditor from "./pages/CardEditor";
import BottomNav from "./components/BottomNav";

export default function App() {
  useApplyTheme();
  useAndroidBackButton();
  const { pathname } = useLocation();
  const goBack = useGoBack();
  const isRoot = ROOT_PATHS.includes(pathname);

  // 写真がブラウザに勝手に消されないよう、起動時に保護をお願いしておく
  useEffect(() => {
    requestPersist();
  }, []);

  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col">
      {/* ヘッダーの高さは 68px（タイムラインの切り替えバーがこの下に固定される） */}
      <header className="sticky top-0 z-20 bg-paper/90 px-5 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="flex h-[68px] items-end pb-2">
          {!isRoot && (
            <button type="button" onClick={goBack} aria-label="戻る" className="-ml-3 mr-1 flex h-11 w-11 shrink-0 items-center justify-center self-end">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
          )}
          <Link to="/" className="mr-auto flex flex-col">
            <span className="font-latin text-[13px] tracking-[0.32em] text-ink/55">NEKO ALBUM</span>
            <span className="font-serif text-[21px] leading-snug font-semibold">うちの子の記録</span>
          </Link>
          {pathname !== "/settings" && (
          <Link to="/settings" aria-label="設定" className="-mr-2 flex h-11 w-11 items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h10" />
            </svg>
          </Link>
          )}
        </div>
      </header>

      <main className="flex-1 px-5 pb-32">
        <Routes>
          <Route path="/" element={<Timeline />} />
          <Route path="/new" element={<EntryEditor />} />
          <Route path="/entry/:id" element={<EntryEditor />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/cards" element={<Cards />} />
          <Route path="/cards/:catId/:month" element={<CardEditor />} />
          <Route path="/cats/new" element={<CatForm />} />
          <Route path="/cats/:id" element={<CatForm />} />
        </Routes>
      </main>
      <BottomNav />
    </div>
  );
}
