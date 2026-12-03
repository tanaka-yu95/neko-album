import { useEffect } from "react";
import { Routes, Route, Link } from "react-router";
import { requestPersist } from "./lib/storage";
import Timeline from "./pages/Timeline";
import EntryEditor from "./pages/EntryEditor";
import Settings from "./pages/Settings";
import CatForm from "./pages/CatForm";
import Cards from "./pages/Cards";
import CardEditor from "./pages/CardEditor";
import BottomNav from "./components/BottomNav";

export default function App() {
  // 写真がブラウザに勝手に消されないよう、起動時に保護をお願いしておく
  useEffect(() => {
    requestPersist();
  }, []);

  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-paper/90 px-4 pt-[calc(0.75rem_+_env(safe-area-inset-top))] pb-3 backdrop-blur">
        <Link to="/" className="text-lg font-bold">
          ねこアルバム
        </Link>
        <Link to="/settings" className="text-sm text-ink/60">
          設定
        </Link>
      </header>

      <main className="flex-1 px-4 pb-28">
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
