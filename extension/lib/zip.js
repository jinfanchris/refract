// 打包和拆开 zip，只用浏览器自带的压缩。文件名用 UTF-8，访达双击就能解开。
const enc = new TextEncoder();
const dec = new TextDecoder();
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
const crc32 = (data) => {
  let c = 0xffffffff;
  for (const b of data) c = TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const pipe = async (data, stream) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer());

/** files: [{ name: '目录/文件.md', text }] → Blob */
export async function zip(files, when = new Date()) {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const body = [];
  const index = [];
  let at = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const raw = enc.encode(f.text);
    const data = await pipe(raw, new CompressionStream('deflate-raw'));
    const head = new DataView(new ArrayBuffer(26));
    [[0, 20], [2, 0x0800], [4, 8], [6, time], [8, date], [22, name.length], [24, 0]].forEach(([o, v]) => head.setUint16(o, v, true));
    [[10, crc32(raw)], [14, data.length], [18, raw.length]].forEach(([o, v]) => head.setUint32(o, v, true));
    const common = new Uint8Array(head.buffer);
    body.push(Uint8Array.of(0x50, 0x4b, 3, 4), common, name, data);
    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, at, true);
    index.push(Uint8Array.of(0x50, 0x4b, 1, 2, 20, 0), common, new Uint8Array(tail.buffer), name);
    at += 30 + name.length + data.length;
  }
  const size = index.reduce((n, x) => n + x.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  return new Blob([...body, ...index, end.buffer], { type: 'application/zip' });
}

/** Blob → Map(文件名 → 文字)。want(文件名) 为假的跳过 */
export async function unzip(blob, want = () => true) {
  const data = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(data.buffer);
  let end = data.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error(T`文件读不懂，可能不完整`);
  const out = new Map();
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    const [method, size, nameLen, extra, note, from] = [view.getUint16(at + 10, true), view.getUint32(at + 20, true), view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true), view.getUint32(at + 42, true)];
    const name = dec.decode(data.subarray(at + 46, at + 46 + nameLen));
    at += 46 + nameLen + extra + note;
    if (name.endsWith('/') || !want(name)) continue;
    const start = from + 30 + view.getUint16(from + 26, true) + view.getUint16(from + 28, true);
    const part = data.subarray(start, start + size);
    out.set(name, dec.decode(method === 8 ? await pipe(part, new DecompressionStream('deflate-raw')) : part));
  }
  return out;
}
