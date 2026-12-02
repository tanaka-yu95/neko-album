import { layoutSeal } from "./seal";

/** 月齢フォトカード（1080×1350、SNS の縦長投稿サイズ） */
export const CARD_W = 1080;
export const CARD_H = 1350;

const PAPER = "#f5efe3";
const FIBER = "#e8e0d0";
const WAVE = "#decaba";
const SHU = "#9d3414";
const KIN = "#c9a24a";
const INK = "#1f1d1b";
const SUB = "#6e645a";

const SERIF = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", "Noto Serif CJK JP", serif';
const BRUSH = `"Yuji Syuku", ${SERIF}`;

/** 写真の枠 */
const PHOTO = { x: 100, y: 100, size: 880 };

export type CardInput = {
  photo: Blob;
  catName: string;
  /** 例：「生後5ヶ月」 */
  ageText: string;
  /** 例：「令和8年11月」 */
  monthLabel: string;
  /** 落款の文字（null なら落款なし） */
  seal: string[] | null;
  caption?: string;
};

export async function renderCard(input: CardInput): Promise<Blob> {
  await loadFonts(input);

  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas を使えませんでした");
  const rand = seeded(hash(input.catName + input.monthLabel)); // 同じ月なら毎回同じ模様に

  // 和紙
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.strokeStyle = FIBER;
  ctx.lineWidth = 1;
  for (let i = 0; i < 500; i++) {
    const x = rand() * CARD_W, y = rand() * CARD_H, l = 6 + rand() * 16, a = rand() * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + l * Math.cos(a), y + l * Math.sin(a));
    ctx.stroke();
  }

  // 青海波（金線の内側・右下だけ。左の文字側へ向かって消える）
  ctx.save();
  roundRect(ctx, 53, 53, CARD_W - 106, CARD_H - 106, 22);
  ctx.clip();
  ctx.drawImage(seigaiha(), 0, 0);
  ctx.restore();

  // 額縁（朱の太枠＋金の細線）
  ctx.strokeStyle = SHU;
  ctx.lineWidth = 16;
  roundRect(ctx, 24, 24, CARD_W - 48, CARD_H - 48, 36);
  ctx.stroke();
  ctx.strokeStyle = KIN;
  ctx.lineWidth = 3;
  roundRect(ctx, 50, 50, CARD_W - 100, CARD_H - 100, 24);
  ctx.stroke();

  // 写真（正方形に中央で切り抜き）
  const bmp = await createImageBitmap(input.photo);
  const side = Math.min(bmp.width, bmp.height);
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, PHOTO.x, PHOTO.y, PHOTO.size, PHOTO.size);
  bmp.close();
  ctx.strokeStyle = KIN;
  ctx.lineWidth = 3;
  ctx.strokeRect(PHOTO.x, PHOTO.y, PHOTO.size, PHOTO.size);

  // 文字
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const textW = input.seal ? 660 : 860; // 落款と重ならない幅
  fitText(ctx, input.catName, 110, 1095, textW, 76, `700 {px}px ${SERIF}`, INK);
  fitText(ctx, input.ageText, 112, 1170, textW, 52, `700 {px}px ${SERIF}`, SHU);
  ctx.font = `400 32px ${SERIF}`;
  ctx.fillStyle = SUB;
  ctx.fillText(input.monthLabel, 114, 1225);
  if (input.caption?.trim()) {
    ctx.font = `400 30px ${SERIF}`;
    ctx.fillStyle = INK;
    ctx.fillText(ellipsize(ctx, input.caption.trim(), textW), 114, 1272);
  }

  // 落款
  if (input.seal) drawSeal(ctx, input.seal, rand);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("画像を作れませんでした"))), "image/jpeg", 0.92),
  );
}

/** 和暦の年月（例：令和8年11月） */
export function japaneseMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  try {
    return new Intl.DateTimeFormat("ja-JP-u-ca-japanese", { era: "long", year: "numeric", month: "long" }).format(new Date(y, m - 1, 1));
  } catch {
    return `${y}年${m}月`;
  }
}

// ---------------------------------------------------------------------------

async function loadFonts(input: CardInput) {
  if (!("fonts" in document)) return;
  const text = input.catName + input.ageText + input.monthLabel + (input.caption ?? "");
  try {
    await Promise.all([
      document.fonts.load(`700 76px ${SERIF}`, text),
      document.fonts.load(`400 32px ${SERIF}`, text),
      // 日本語の Web フォントは文字ごとに分割されているので、使う文字を渡して読み込む
      input.seal ? document.fonts.load(`400 64px "Yuji Syuku"`, input.seal.join("")) : Promise.resolve(),
    ]);
  } catch {
    /* 読み込めなくても代わりの書体で描く */
  }
}

/** 青海波の層（右下の帯だけ、左へ向かって透明に） */
function seigaiha() {
  const c = document.createElement("canvas");
  c.width = CARD_W;
  c.height = CARD_H;
  const g = c.getContext("2d")!;
  const r = 40;
  g.lineWidth = 2;
  g.strokeStyle = WAVE;
  g.fillStyle = PAPER;
  for (let row = 0; row < 14; row++) {
    const cy = 990 + row * r * 0.55;
    for (let col = -1; col < 16; col++) {
      const cx = col * r * 2 + (row % 2 ? r : 0);
      for (let k = 4; k >= 1; k--) {
        const rr = (r * k) / 4;
        g.beginPath();
        g.arc(cx, cy, rr, Math.PI, Math.PI * 2);
        g.closePath();
        if (k % 2 === 0) g.fill();
        g.stroke();
      }
    }
  }
  // 帯の外と、左側（文字のある側）を消す
  g.globalCompositeOperation = "destination-in";
  const grad = g.createLinearGradient(560, 0, 860, 0);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = grad;
  g.fillRect(0, 1000, CARD_W, CARD_H - 1000);
  return c;
}

/** 落款：朱の印に文字を白抜きし、縁と字に彫りのかすれを入れる */
function drawSeal(ctx: CanvasRenderingContext2D, chars: string[], rand: () => number) {
  const L = layoutSeal(chars);
  const cell = L.rows <= 2 ? 62 : 46;
  const pad = 12;
  const w = L.cols * cell + pad * 2;
  const h = L.rows * cell + pad * 2;
  const S = 2; // 高解像度で描いてから縮小
  const c = document.createElement("canvas");
  c.width = w * S;
  c.height = h * S;
  const g = c.getContext("2d")!;
  g.scale(S, S);

  g.fillStyle = SHU;
  roundRect(g, 0, 0, w, h, 5);
  g.fill();

  // 文字を切り抜く
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = "#000";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `400 ${Math.round(cell * 0.96)}px ${BRUSH}`;
  for (const gl of L.glyphs) {
    let x = pad + gl.x * L.cols * cell;
    let y = pad + gl.y * L.rows * cell;
    if (gl.small) {
      x += cell * 0.12;
      y -= cell * 0.12;
    }
    g.save();
    g.translate(x, y);
    if (gl.rotate) g.rotate(Math.PI / 2);
    g.fillText(gl.char, 0, 0);
    g.restore();
  }

  // 縁の欠け
  const edge = Math.round((w + h) / 10);
  for (let i = 0; i < edge; i++) {
    const side = Math.floor(rand() * 4);
    const t = rand();
    const [x, y] = side === 0 ? [t * w, 0] : side === 1 ? [w, t * h] : side === 2 ? [t * w, h] : [0, t * h];
    g.beginPath();
    g.arc(x, y, 1 + rand() * 4, 0, Math.PI * 2);
    g.fill();
  }
  // 面のかすれ
  const specks = Math.round((w * h) / 220);
  for (let i = 0; i < specks; i++) {
    g.beginPath();
    g.arc(rand() * w, rand() * h, 0.4 + rand() * 1.2, 0, Math.PI * 2);
    g.fill();
  }

  // 右下に少し傾けて押す
  const cx = 975 - w / 2;
  const cy = 1258 - h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-3 * Math.PI) / 180);
  ctx.globalAlpha = 0.95;
  ctx.drawImage(c, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** 枠に収まるよう、文字を少しずつ小さくして描く */
function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, font: string, color: string) {
  let px = size;
  ctx.font = font.replace("{px}", String(px));
  while (ctx.measureText(text).width > maxW && px > size * 0.6) {
    px -= 2;
    ctx.font = font.replace("{px}", String(px));
  }
  ctx.fillStyle = color;
  ctx.fillText(ellipsize(ctx, text, maxW), x, y);
}

function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  if (ctx.measureText(text).width <= maxW) return text;
  const chars = [...text];
  while (chars.length && ctx.measureText(chars.join("") + "…").width > maxW) chars.pop();
  return chars.join("") + "…";
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return h >>> 0;
}

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
