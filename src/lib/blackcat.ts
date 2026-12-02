/**
 * 黒猫補正：暗い部分だけを持ち上げて、つぶれた毛並みや表情を見えるようにする。
 * 明るい部分（背景・白い壁など）はほぼ変えない。
 *
 * strength: 0〜100（0 で無補正）
 */
export function applyBlackCatCorrection(img: ImageData, strength: number): ImageData {
  const s = Math.max(0, Math.min(100, strength)) / 100;
  if (s === 0) return img;

  const lut = buildCurve(s);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    // 明るさ（0〜255）
    const y = (r * 54 + g * 183 + b * 19) >> 8;
    if (y === 0) {
      // 真っ黒は色を持たないので、グレーとして持ち上げる
      d[i] = d[i + 1] = d[i + 2] = lut[0];
      continue;
    }
    // 色味を保つため RGB を同じ倍率で持ち上げる。
    // ただし倍率を上げすぎると色ノイズが目立つので上限を設け、届かない分は無彩色（グレー）で足す
    const target = lut[y];
    const k = Math.min(target / y, MAX_GAIN);
    const add = target - y * k;
    d[i] = Math.min(255, r * k + add);
    d[i + 1] = Math.min(255, g * k + add);
    d[i + 2] = Math.min(255, b * k + add);
  }
  return img;
}

const MAX_GAIN = 6;

/** 明るさ 0〜255 → 補正後の明るさ の対応表 */
function buildCurve(s: number): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256);
  const gamma = 1 + 2.4 * s; // 強いほど暗部が持ち上がる
  for (let v = 0; v < 256; v++) {
    const x = v / 255;
    const lifted = Math.pow(x, 1 / gamma);
    const w = Math.pow(1 - x, 2); // 暗いほど効く重み（ハイライトを守る）
    lut[v] = Math.round((x + w * (lifted - x)) * 255);
  }
  return lut;
}

/** Blob に補正をかけて新しい JPEG Blob を返す */
export async function correctBlob(blob: Blob, strength: number, quality = 0.88): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas を使えませんでした");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  ctx.putImageData(applyBlackCatCorrection(data, strength), 0, 0);
  return canvas.convertToBlob({ type: "image/jpeg", quality });
}
