/**
 * 落款（ハンコ）の文字配置。縦書き・右の列から読む。
 * 文字は伸ばさず、文字数が少ない列は間隔を広げてそろえる。
 */

/** 文字数 → 右の列から順に、各列に入る文字数 */
const COLUMNS: Record<number, number[]> = {
  1: [1],
  2: [2],
  3: [2, 1],
  4: [2, 2],
  5: [3, 2],
  6: [3, 3],
};

export const SEAL_MAX_CHARS = 6;

/** 縦書きで90度回す文字（長音・波ダッシュなど） */
const ROTATE = new Set([..."ー〜～−…‥"]);
/** 縦書きで右上に寄せる小書き文字 */
const SMALL = new Set([..."ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶ"]);

export type SealGlyph = {
  char: string;
  /** セル中心。印全体の幅・高さを 1 とした割合 */
  x: number;
  y: number;
  rotate: boolean;
  small: boolean;
};

export type SealLayout = {
  /** 列数・行数（印の縦横比 = cols : rows） */
  cols: number;
  rows: number;
  glyphs: SealGlyph[];
};

/** 印に使う文字列を決める（未設定なら名前。長すぎる・空なら null） */
export function sealChars(name: string, sealText?: string): string[] | null {
  const chars = [...(sealText?.trim() || name.trim()).replace(/\s/g, "")];
  if (chars.length === 0 || chars.length > SEAL_MAX_CHARS) return null;
  return chars;
}

export function layoutSeal(chars: string[]): SealLayout {
  const cols = COLUMNS[chars.length];
  if (!cols) throw new Error(`印の文字は1〜${SEAL_MAX_CHARS}文字にしてください`);
  const rows = Math.max(...cols);
  const glyphs: SealGlyph[] = [];
  let i = 0;
  cols.forEach((count, c) => {
    const x = 1 - (c + 0.5) / cols.length; // 右の列から
    for (let j = 0; j < count; j++) {
      const char = chars[i++];
      glyphs.push({
        char,
        x,
        y: (j + 0.5) / count,
        rotate: ROTATE.has(char),
        small: SMALL.has(char),
      });
    }
  });
  return { cols: cols.length, rows, glyphs };
}
