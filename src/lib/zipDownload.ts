// Download many files as one .zip, made in the browser. Photos are already compressed, so files are stored as they are.

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (const x of b) c = CRC[(c ^ x) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** Little-endian fields: [value, bytes] pairs. */
const header = (fields: [number, 2 | 4][]) => {
  const out = new DataView(new ArrayBuffer(fields.reduce((n, [, size]) => n + size, 0)));
  let at = 0;
  for (const [value, size] of fields) {
    if (size === 2) out.setUint16(at, value, true);
    else out.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(out.buffer);
};

/** A zip with every file stored uncompressed. */
export function makeZip(files: { name: string; data: Uint8Array }[]): Blob {
  const parts: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = new TextEncoder().encode(f.name);
    // UTF-8 names, stored, no date (1 Jan 1980), CRC, sizes, name length, no extra field
    const shared: [number, 2 | 4][] = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x21, 2], [crc32(f.data), 4], [f.data.length, 4], [f.data.length, 4], [name.length, 2], [0, 2]];
    const local = header([[0x04034b50, 4], ...shared]);
    parts.push(local, name, f.data);
    directory.push(header([[0x02014b50, 4], [20, 2], ...shared, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]]), name);
    offset += local.length + name.length + f.data.length;
  }
  const size = directory.reduce((n, d) => n + d.length, 0);
  const end = header([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [offset, 4], [0, 2]]);
  return new Blob([...parts, ...directory, end] as BlobPart[], { type: "application/zip" });
}

export async function downloadZip(files: { name: string; url: string }[], zipName: string, onProgress?: (done: number, total: number) => void) {
  const used = new Set<string>();
  const ready: { name: string; data: Uint8Array }[] = [];
  for (const f of files) {
    // Not from the cache: the copy an <img> left there may lack the header that lets us read it.
    const res = await fetch(f.url, { cache: "no-store" }).catch(() => null);
    if (!res?.ok) throw new Error(`Couldn't download ${f.name}. Refresh the page and try again.`);
    const base = f.name.replace(/[\\/:*?"<>|]+/g, "_") || "file";
    let name = base;
    for (let i = 2; used.has(name.toLowerCase()); i++) name = base.replace(/(\.[^.]+)?$/, ext => `-${i}${ext}`);
    used.add(name.toLowerCase());
    ready.push({ name, data: new Uint8Array(await res.arrayBuffer()) });
    onProgress?.(ready.length, files.length);
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(makeZip(ready));
  a.download = zipName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
