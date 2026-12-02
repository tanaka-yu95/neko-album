/**
 * 最小限の ZIP 読み書き（無圧縮）。
 * 写真は JPEG ですでに圧縮されているので、圧縮しなくてもサイズはほぼ変わらない。
 * 書き出した ZIP は Mac の Finder や Windows で普通に開ける。
 */

export type ZipInput = { name: string; data: Blob };

const enc = new TextEncoder();

/** CRC-32（ZIP のチェックサム） */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(d: Date) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

/** ファイルの一覧から ZIP の Blob を作る。onProgress は 0〜1 */
export async function createZip(files: ZipInput[], onProgress?: (p: number) => void): Promise<Blob> {
  const parts: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const { time, date } = dosDateTime(new Date());

  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const name = enc.encode(f.name);
    const bytes = new Uint8Array(await f.data.arrayBuffer());
    const crc = crc32(bytes);
    const size = bytes.length;

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true); // 展開に必要なバージョン
    local.setUint16(6, 0x0800, true); // ファイル名は UTF-8
    local.setUint16(8, 0, true); // 無圧縮
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    parts.push(local.buffer, name, f.data); // 中身は Blob のまま渡してメモリのコピーを減らす

    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true);
    cd.setUint16(12, time, true);
    cd.setUint16(14, date, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, size, true);
    cd.setUint32(24, size, true);
    cd.setUint16(28, name.length, true);
    cd.setUint32(42, offset, true);
    const entry = new Uint8Array(46 + name.length);
    entry.set(new Uint8Array(cd.buffer), 0);
    entry.set(name, 46);
    central.push(entry);

    offset += 30 + name.length + size;
    onProgress?.((i + 1) / files.length);
  }

  const cdSize = central.reduce((n, e) => n + e.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true);
  end.setUint32(16, offset, true);

  if (files.length > 0xffff || offset > 0xffffffff) throw new Error("データが多すぎて1つのファイルにまとめられません");
  return new Blob([...parts, ...central, end.buffer], { type: "application/zip" });
}

/** ZIP を読んで「ファイル名 → 中身」を返す（このアプリが作った無圧縮 ZIP 用） */
export async function readZip(file: Blob): Promise<Map<string, Blob>> {
  const tail = new DataView(await file.slice(Math.max(0, file.size - 22)).arrayBuffer());
  if (tail.byteLength < 22 || tail.getUint32(0, true) !== 0x06054b50) throw new ZipError();
  const count = tail.getUint16(10, true);
  const cdSize = tail.getUint32(12, true);
  const cdOffset = tail.getUint32(16, true);
  const cd = new DataView(await file.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
  const dec = new TextDecoder();
  const out = new Map<string, Blob>();

  let p = 0;
  for (let i = 0; i < count; i++) {
    if (cd.getUint32(p, true) !== 0x02014b50) throw new ZipError();
    const method = cd.getUint16(p + 10, true);
    const size = cd.getUint32(p + 20, true);
    const nameLen = cd.getUint16(p + 28, true);
    const extraLen = cd.getUint16(p + 30, true);
    const commentLen = cd.getUint16(p + 32, true);
    const localOffset = cd.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) continue; // フォルダ
    if (method !== 0) throw new ZipError(true);

    const local = new DataView(await file.slice(localOffset, localOffset + 30).arrayBuffer());
    const start = localOffset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
    out.set(name, file.slice(start, start + size));
  }
  return out;
}

export class ZipError extends Error {
  constructor(compressed = false) {
    super(
      compressed
        ? "圧縮し直されたファイルは読み込めません。このアプリで作ったバックアップをそのまま選んでください"
        : "バックアップファイルとして読み込めませんでした",
    );
  }
}
