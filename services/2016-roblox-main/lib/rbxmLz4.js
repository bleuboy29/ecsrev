export function inflateLz4(src, outLen) {
  const out = Buffer.alloc(outLen);
  let i = 0, o = 0;
  while (i < src.length) {
    const token = src[i++];
    let lit = token >> 4;
    if (lit === 15) { let b; do { b = src[i++]; lit += b; } while (b === 255); }
    if (i + lit > src.length || o + lit > outLen) throw new Error('bad lz4');
    Buffer.from(src.buffer, src.byteOffset + i, lit).copy(out, o); i += lit; o += lit;
    if (i >= src.length) break;
    const off = src[i] | (src[i + 1] << 8); i += 2;
    let ml = token & 15;
    if (ml === 15) { let b; do { b = src[i++]; ml += b; } while (b === 255); }
    ml += 4;
    if (!off || off > o || o + ml > outLen) throw new Error('bad lz4');
    let from = o - off;
    for (let k = 0; k < ml; k++) out[o++] = out[from++];
  }
  if (o !== outLen) throw new Error('bad lz4 size');
  return out;
}
