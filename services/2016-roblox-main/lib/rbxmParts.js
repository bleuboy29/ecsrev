// services/2016-roblox-main/lib/rbxmParts.js
// Reads a binary .rbxm (R6 rig) and returns each body part with its colour and size.

const PART_TYPES = {
  'Head': 'Head',
  'Torso': 'Torso',
  'Left Arm': 'LeftArm',
  'Right Arm': 'RightArm',
  'Left Leg': 'LeftLeg',
  'Right Leg': 'RightLeg',
};

function lz4(src, outLen) {
  const out = new Uint8Array(outLen);
  let i = 0, o = 0;
  while (i < src.length) {
    const token = src[i++];
    let lit = token >> 4;
    if (lit === 15) { let b; do { b = src[i++]; lit += b; } while (b === 255); }
    if (i + lit > src.length || o + lit > outLen) throw new Error('bad lz4');
    for (let k = 0; k < lit; k++) out[o++] = src[i++];
    if (i >= src.length) break;
    const off = src[i] | (src[i + 1] << 8); i += 2;
    let ml = token & 15;
    if (ml === 15) { let b; do { b = src[i++]; ml += b; } while (b === 255); }
    ml += 4;
    if (!off || off > o || o + ml > outLen) throw new Error('bad lz4');
    let from = o - off;
    for (let k = 0; k < ml; k++) out[o++] = out[from++];
  }
  return out;
}

function floats(d, p, n) {
  const dv = new DataView(new ArrayBuffer(4));
  const r = [];
  for (let i = 0; i < n; i++) {
    const raw = ((d[p + i] << 24) | (d[p + n + i] << 16) | (d[p + 2 * n + i] << 8) | d[p + 3 * n + i]) >>> 0;
    dv.setUint32(0, ((raw >>> 1) | (raw << 31)) >>> 0);
    r.push(dv.getFloat32(0));
  }
  return r;
}

export function extractParts(input) {
  const u = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (String.fromCharCode(...u.subarray(0, 8)) !== '<roblox!') return [];
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  const td = new TextDecoder();
  const cls = {}, names = {}, cols = {}, sizes = {};
  let pos = 32;
  while (pos + 16 <= u.length) {
    const tag = String.fromCharCode(...u.subarray(pos, pos + 4));
    const cl = dv.getUint32(pos + 4, true), rl = dv.getUint32(pos + 8, true);
    pos += 16;
    const sz = cl ? cl : rl;
    if (rl > 64 * 1024 * 1024 || pos + sz > u.length) throw new Error('bad chunk');
    const d = cl ? lz4(u.subarray(pos, pos + sz), rl) : u.subarray(pos, pos + sz);
    pos += sz;
    if (tag.startsWith('END')) break;
    const dd = new DataView(d.buffer, d.byteOffset, d.byteLength);
    if (tag === 'INST') {
      const id = dd.getUint32(0, true), L = dd.getUint32(4, true);
      const name = td.decode(d.subarray(8, 8 + L));
      const cnt = dd.getUint32(8 + L + 1, true);
      if (cnt > 20000) throw new Error('too many');
      cls[id] = { name, n: cnt };
    } else if (tag === 'PROP') {
      const id = dd.getUint32(0, true), L = dd.getUint32(4, true);
      const prop = td.decode(d.subarray(8, 8 + L));
      const type = d[8 + L];
      let p = 9 + L;
      const c = cls[id];
      if (!c || c.name !== 'Part') continue;
      if (prop === 'Name' && type === 1) {
        const a = [];
        for (let k = 0; k < c.n; k++) { const l = dd.getUint32(p, true); p += 4; a.push(td.decode(d.subarray(p, p + l))); p += l; }
        names[id] = a;
      } else if (prop === 'Color3uint8' && type === 26) {
        const a = [];
        for (let k = 0; k < c.n; k++) a.push([d[p + k], d[p + c.n + k], d[p + 2 * c.n + k]]);
        cols[id] = a;
      } else if ((prop === 'size' || prop === 'Size') && type === 14) {
        const x = floats(d, p, c.n), y = floats(d, p + c.n * 4, c.n), z = floats(d, p + c.n * 8, c.n);
        sizes[id] = x.map((v, i) => [v, y[i], z[i]].map(n => Math.round(n * 1000) / 1000));
      }
    }
  }
  const hex = c => '#' + c.map(x => ('0' + x.toString(16)).slice(-2)).join('');
  const parts = [];
  for (const id of Object.keys(cls)) {
    if (cls[id].name !== 'Part' || !names[id]) continue;
    names[id].forEach((n, i) => {
      if (!PART_TYPES[n]) return;
      parts.push({
        name: n,
        type: PART_TYPES[n],
        props: { color: cols[id] && cols[id][i] ? hex(cols[id][i]) : null, size: sizes[id] ? sizes[id][i] : null },
      });
    });
  }
  return parts;
}
