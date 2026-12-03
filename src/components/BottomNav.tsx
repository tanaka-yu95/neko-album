import { Link, useLocation } from "react-router";

const TABS = [
  { to: "/", label: "ALBUM", ja: "アルバム" },
  { to: "/cards", label: "CARDS", ja: "月齢カード" },
];

/** 下部タブ（アルバム・月齢カードのトップでだけ表示） */
export default function BottomNav() {
  const { pathname } = useLocation();
  if (!TABS.some((t) => t.to === pathname)) return null;

  return (
    <nav
      aria-label="メイン"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <div className="mx-auto flex h-[68px] max-w-xl items-center justify-center gap-16">
        {TABS.map((t) => {
          const on = t.to === pathname;
          return (
            <Link
              key={t.to}
              to={t.to}
              aria-label={t.ja}
              aria-current={on ? "page" : undefined}
              className={`flex flex-col items-center gap-1 px-2 py-2 ${on ? "text-ink" : "text-ink/45"}`}
            >
              <span className="font-latin text-[15px] font-semibold tracking-[0.25em]">{t.label}</span>
              <span className={`h-px w-5 ${on ? "bg-shu" : "bg-transparent"}`} />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
