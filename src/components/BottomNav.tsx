import { Link, useLocation } from "react-router";

const TABS = [
  { to: "/", label: "アルバム", icon: "M4 5h12v10H4zM4 12l3.5-3 3 2.5L13 9l3 3" },
  { to: "/cards", label: "月齢カード", icon: "M5 3h10v14H5zM7.5 13.5h5M8 5.5h4v5H8z" },
];

/** 下部タブ（アルバム・月齢カードのトップでだけ表示） */
export default function BottomNav() {
  const { pathname } = useLocation();
  if (!TABS.some((t) => t.to === pathname)) return null;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-ink/10 bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex max-w-xl">
        {TABS.map((t) => {
          const on = t.to === pathname;
          return (
            <Link key={t.to} to={t.to} className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${on ? "font-bold text-shu" : "text-ink/45"}`}>
              <svg viewBox="0 0 20 20" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                <path d={t.icon} />
              </svg>
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
