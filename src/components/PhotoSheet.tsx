import { useEffect, useState } from "react";
import { renderDisplay, type PhotoDraft } from "../db/entries";
import { useObjectUrl } from "./CatAvatar";
import { useCloseOnBack } from "../lib/back";

/** 補正をかけた表示用画像を作る（スライダー操作中は少し待ってから計算） */
export function useDisplayBlob(original: Blob, blackCat: number, delay = 120) {
  const [blob, setBlob] = useState<Blob>();
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      renderDisplay(original, blackCat).then((b) => alive && setBlob(b));
    }, blackCat === 0 ? 0 : delay);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [original, blackCat, delay]);
  return blob;
}

export function DraftImage({ draft, className }: { draft: Pick<PhotoDraft, "original" | "blackCat">; className?: string }) {
  const url = useObjectUrl(useDisplayBlob(draft.original, draft.blackCat));
  return url ? <img src={url} alt="" className={className} /> : <div className={`${className} bg-ink/10`} />;
}

const DEFAULT_STRENGTH = 50;

type Props = {
  draft: PhotoDraft;
  index: number;
  total: number;
  onChange: (patch: Partial<PhotoDraft>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  onClose: () => void;
};

/** 写真1枚の編集：黒猫補正・並べ替え・削除 */
export default function PhotoSheet({ draft, index, total, onChange, onMove, onRemove, onClose }: Props) {
  // スライダーは手元の値ですぐ動かし、確定は離したときに
  const [strength, setStrength] = useState(draft.blackCat || DEFAULT_STRENGTH);
  const [showOriginal, setShowOriginal] = useState(false);
  const on = draft.blackCat > 0;
  useCloseOnBack(onClose);

  const displayUrl = useObjectUrl(useDisplayBlob(draft.original, on ? strength : 0));
  const originalUrl = useObjectUrl(draft.original);
  const url = showOriginal ? originalUrl : displayUrl;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#14120f] text-[#f1ece3]">
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm text-white/70">
          {index + 1} / {total}
        </span>
        <button onClick={onClose} className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-bold">
          完了
        </button>
      </div>

      {/* 押している間は補正前を表示 */}
      <div
        className="relative flex flex-1 touch-none items-center justify-center overflow-hidden select-none"
        onPointerDown={() => on && setShowOriginal(true)}
        onPointerUp={() => setShowOriginal(false)}
        onPointerLeave={() => setShowOriginal(false)}
        onPointerCancel={() => setShowOriginal(false)}
      >
        {url && <img src={url} alt="" draggable={false} className="max-h-full max-w-full object-contain" />}
        {on && (
          <span className="absolute top-2 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs">
            {showOriginal ? "補正前" : "長押しで補正前と比べる"}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-4 px-5 pt-4 pb-6">
        <label className="flex items-center justify-between">
          <span>
            <span className="font-bold">黒猫補正</span>
            <span className="ml-2 text-xs text-white/60">暗くつぶれた毛並みを持ち上げます</span>
          </span>
          <input
            type="checkbox"
            checked={on}
            onChange={(e) => onChange({ blackCat: e.target.checked ? strength : 0 })}
            className="h-6 w-6 accent-kin"
          />
        </label>

        <input
          type="range"
          min={10}
          max={100}
          step={5}
          value={strength}
          disabled={!on}
          onChange={(e) => setStrength(Number(e.target.value))}
          onPointerUp={() => onChange({ blackCat: strength })}
          onKeyUp={() => onChange({ blackCat: strength })}
          className="w-full accent-kin disabled:opacity-30"
          aria-label="補正の強さ"
        />

        <div className="flex items-center justify-between text-sm">
          <div className="flex gap-2">
            <button onClick={() => onMove(-1)} disabled={index === 0} className="rounded-full bg-white/15 px-4 py-2 disabled:opacity-30">
              ← 前へ
            </button>
            <button onClick={() => onMove(1)} disabled={index === total - 1} className="rounded-full bg-white/15 px-4 py-2 disabled:opacity-30">
              後ろへ →
            </button>
          </div>
          <button onClick={onRemove} className="px-2 py-2 text-[#f0a48a]">
            削除
          </button>
        </div>
      </div>
    </div>
  );
}
