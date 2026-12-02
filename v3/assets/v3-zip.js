async function zipStore(entries) {
  const encoder = new TextEncoder(),
    local = [],
    central = [];
  let offset = 0;
  const table = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  for (const [name, content] of entries) {
    const bytes =
        typeof content === "string"
          ? encoder.encode(content)
          : new Uint8Array(await content.arrayBuffer()),
      path = encoder.encode(name);
    let crc = 0xffffffff;
    for (const byte of bytes) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
    crc = (crc ^ 0xffffffff) >>> 0;
    const l = new Uint8Array(30 + path.length),
      v = new DataView(l.buffer);
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 0x800, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, bytes.length, true);
    v.setUint32(22, bytes.length, true);
    v.setUint16(26, path.length, true);
    l.set(path, 30);
    local.push(l, bytes);
    const c = new Uint8Array(46 + path.length),
      w = new DataView(c.buffer);
    w.setUint32(0, 0x02014b50, true);
    w.setUint16(4, 20, true);
    w.setUint16(6, 20, true);
    w.setUint16(8, 0x800, true);
    w.setUint32(16, crc, true);
    w.setUint32(20, bytes.length, true);
    w.setUint32(24, bytes.length, true);
    w.setUint16(28, path.length, true);
    w.setUint32(42, offset, true);
    c.set(path, 46);
    central.push(c);
    offset += l.length + bytes.length;
  }
  const size = central.reduce((n, c) => n + c.length, 0),
    end = new Uint8Array(22),
    v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, entries.length, true);
  v.setUint16(10, entries.length, true);
  v.setUint32(12, size, true);
  v.setUint32(16, offset, true);
  return new Blob([...local, ...central, end], { type: "application/zip" });
}

window.zipStore = zipStore;
