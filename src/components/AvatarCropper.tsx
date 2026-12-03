import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useObjectUrl } from "./CatAvatar";
import { useCloseOnBack } from "../lib/back";

type Props = {
  file: Blob;
  onCancel: () => void;
  onDone: (blob: Blob) => void;
};

/** 表示枠の大きさ（CSS px） */
const VIEW = 280;
/** 書き出すアイコンの大きさ（px） */
const OUT = 256;
const MAX_ZOOM = 4;

/**
 * プロフィールアイコンの切り抜き。
 * ドラッグで位置、ピンチ・ホイール・スライダーで拡大。
 */
export default function AvatarCropper({ file, onCancel, onDone }: Props) {
  const url = useObjectUrl(file);
  useCloseOnBack(onCancel);
  const imgRef = useRef<HTMLImageElement>(null);
  const [natural, setNatural] = useState<{ w: number; h: number }>();
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  // 枠を必ず覆う最小の倍率
  const baseScale = natural ? VIEW / Math.min(natural.w, natural.h) : 1;
  const scale = baseScale * zoom;

  /** 画像が枠からはみ出さないよう位置を制限する */
  const clamp = (o: { x: number; y: number }, z = zoom) => {
    if (!natural) return o;
    const s = baseScale * z;
    const mx = Math.max(0, (natural.w * s - VIEW) / 2);
    const my = Math.max(0, (natural.h * s - VIEW) / 2);
    return { x: Math.max(-mx, Math.min(mx, o.x)), y: Math.max(-my, Math.min(my, o.y)) };
  };

  const applyZoom = (z: number) => {
    const nz = Math.max(1, Math.min(MAX_ZOOM, z));
    setZoom(nz);
    setOffset((o) => clamp(o, nz));
  };

  // --- ドラッグ・ピンチ ---
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);

  const dist = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const onPointerDown = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) pinchStart.current = { dist: dist(), zoom };
  };

  const onPointerMove = (e: PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinchStart.current) {
      applyZoom(pinchStart.current.zoom * (dist() / pinchStart.current.dist));
    } else if (pointers.current.size === 1) {
      setOffset((o) => clamp({ x: o.x + e.clientX - prev.x, y: o.y + e.clientY - prev.y }));
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
  };

  // ホイールはページのスクロールを止めたいので passive: false で登録する
  const viewRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      applyZoom(zoomRef.current * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [natural]);

  // --- 書き出し ---
  const [busy, setBusy] = useState(false);
  const exportAvatar = async () => {
    const img = imgRef.current;
    if (!img || !natural) return;
    setBusy(true);
    try {
      const srcSize = VIEW / scale;
      const sx = natural.w / 2 - offset.x / scale - srcSize / 2;
      const sy = natural.h / 2 - offset.y / scale - srcSize / 2;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = OUT;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas を使えませんでした");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, sx, sy, srcSize, srcSize, 0, 0, OUT, OUT);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
      if (blob) onDone(blob);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-black/90 p-6">
      <p className="text-sm text-white/80">ドラッグで位置、ピンチで拡大</p>

      <div
        ref={viewRef}
        className="relative touch-none overflow-hidden rounded-full bg-black ring-4 ring-kin select-none"
        style={{ width: VIEW, height: VIEW }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {url && (
          <img
            ref={imgRef}
            src={url}
            alt=""
            draggable={false}
            onLoad={(e) => {
              const el = e.currentTarget;
              setNatural({ w: el.naturalWidth, h: el.naturalHeight });
            }}
            className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
            style={
              natural && {
                width: natural.w * scale,
                height: natural.h * scale,
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              }
            }
          />
        )}
      </div>

      <input
        type="range"
        min={1}
        max={MAX_ZOOM}
        step={0.01}
        value={zoom}
        onChange={(e) => applyZoom(Number(e.target.value))}
        className="w-64 accent-kin"
        aria-label="拡大"
      />

      <div className="flex gap-3">
        <button onClick={onCancel} className="rounded-full px-6 py-2 text-white/80">
          キャンセル
        </button>
        <button
          onClick={exportAvatar}
          disabled={!natural || busy}
          className="rounded-full bg-[#9d3414] px-6 py-2 font-bold text-white disabled:opacity-50"
        >
          この範囲で決定
        </button>
      </div>
    </div>
  );
}
