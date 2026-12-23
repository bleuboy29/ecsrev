// services/2016-roblox-main/lib/robloxMesh.js
// Roblox .mesh (versions 1.xx text, 2.00, 3.00 binary) -> Wavefront .obj text.

function toObj(verts, faces) {
  // verts: [{p:[x,y,z], n:[x,y,z], t:[u,v]}], faces: flat array of vertex indexes (3 per triangle)
  const out = ['# converted from Roblox .mesh'];
  for (const v of verts) out.push(`v ${v.p[0]} ${v.p[1]} ${v.p[2]}`);
  for (const v of verts) out.push(`vt ${v.t[0]} ${1 - v.t[1]}`);        // Roblox v axis points down
  for (const v of verts) out.push(`vn ${v.n[0]} ${v.n[1]} ${v.n[2]}`);
  for (let i = 0; i + 2 < faces.length; i += 3) {
    const a = faces[i] + 1, b = faces[i + 1] + 1, c = faces[i + 2] + 1;
    out.push(`f ${a}/${a}/${a} ${b}/${b}/${b} ${c}/${c}/${c}`);
  }
  return out.join('\n');
}

function parseText(text) {                       // version 1.00 / 1.01
  const lines = text.split(/\r?\n/);
  const scale = lines[0].includes('1.01') ? 1 : 0.5;       // 1.00 vertices are stored doubled
  const nums = (lines.slice(2).join('').match(/-?\d+(\.\d+)?(e-?\d+)?/gi) || []).map(Number);
  const verts = [], faces = [];
  for (let i = 0; i + 8 < nums.length; i += 9) {
    verts.push({ p: [nums[i] * scale, nums[i + 1] * scale, nums[i + 2] * scale], n: [nums[i + 3], nums[i + 4], nums[i + 5]], t: [nums[i + 6], nums[i + 7]] });
    faces.push(verts.length - 1);
  }
  return { verts, faces };
}

export function meshToObj(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const head = buf.toString('latin1', 0, 12);
  if (!head.startsWith('version ')) throw new Error('Not a Roblox mesh');
  const nl = buf.indexOf(0x0a);
  const version = buf.toString('latin1', 8, nl).trim();
  if (version.startsWith('1.')) {
    const r = parseText(buf.toString('utf8'));
    if (!r.verts.length) throw new Error('Empty mesh');
    return toObj(r.verts, r.faces);
  }
  let p = nl + 1, vertSize, faceSize, numVerts, numFaces, lods = null;
  if (version.startsWith('2.')) {
    p += 2;                                              // header size (12)
    vertSize = buf[p++]; faceSize = buf[p++];
    numVerts = buf.readUInt32LE(p); p += 4;
    numFaces = buf.readUInt32LE(p); p += 4;
  } else if (version.startsWith('3.') || version.startsWith('4.')) {
    p += 2;                                              // header size
    vertSize = buf[p++]; faceSize = buf[p++];
    p += 2;                                              // lod offset size
    const numLods = buf.readUInt16LE(p); p += 2;
    numVerts = buf.readUInt32LE(p); p += 4;
    numFaces = buf.readUInt32LE(p); p += 4;
    if (version.startsWith('4.')) throw new Error('Mesh version 4 (skinned) is not supported');
    lods = { count: numLods };
  } else throw new Error('Unknown mesh version ' + version);
  if (numVerts <= 0 || numVerts > 500000 || numFaces <= 0 || numFaces > 1000000) throw new Error('Bad mesh size');
  if (vertSize < 32 || faceSize !== 12) throw new Error('Unsupported mesh layout');
  if (p + numVerts * vertSize + numFaces * faceSize > buf.length) throw new Error('Mesh file is cut off');
  const verts = [];
  for (let i = 0; i < numVerts; i++) {
    const o = p + i * vertSize;
    verts.push({
      p: [buf.readFloatLE(o), buf.readFloatLE(o + 4), buf.readFloatLE(o + 8)],
      n: [buf.readFloatLE(o + 12), buf.readFloatLE(o + 16), buf.readFloatLE(o + 20)],
      t: [buf.readFloatLE(o + 24), buf.readFloatLE(o + 28)],
    });
  }
  p += numVerts * vertSize;
  let faceCount = numFaces;
  if (lods && lods.count > 1) {                          // v3: faces first, then the LOD table; only the best level (LOD 0) is drawn
    const lodStart = p + numFaces * faceSize;
    if (lodStart + 8 <= buf.length) faceCount = Math.min(numFaces, buf.readUInt32LE(lodStart + 4) - buf.readUInt32LE(lodStart)) || numFaces;
  }
  const faces = [];
  for (let i = 0; i < faceCount * 3; i++) {
    const idx = buf.readUInt32LE(p + i * 4);
    if (idx >= numVerts) throw new Error('Bad mesh index');
    faces.push(idx);
  }
  return toObj(verts, faces);
}
