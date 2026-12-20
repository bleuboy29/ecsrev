// services/2016-roblox-main/lib/rbxm.js
// Читает .rbxm (бинарный) и .rbxmx (XML) и возвращает список объектов внутри.

function lz4(src, outLen) {
  const out = Buffer.alloc(outLen);
  let i = 0, o = 0;
  while (i < src.length) {
    const token = src[i++];
    let lit = token >> 4;
    if (lit === 15) { let b; do { b = src[i++]; lit += b; } while (b === 255); }
    if (i + lit > src.length || o + lit > outLen) throw new Error('bad lz4');
    src.copy(out, o, i, i + lit); i += lit; o += lit;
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

function readInts(buf, pos, count) {
  const res = new Array(count);
  if (pos + count * 4 > buf.length) throw new Error('bad ints');
  for (let n = 0; n < count; n++) {
    const raw = ((buf[pos + n] << 24) | (buf[pos + count + n] << 16) | (buf[pos + 2 * count + n] << 8) | buf[pos + 3 * count + n]) >>> 0;
    res[n] = (raw >>> 1) ^ -(raw & 1);
  }
  return res;
}

function parseBinary(buf) {
  const classes = {};            // classId -> { name, refs[] }
  const names = {};              // classId -> [names]
  let pos = 32;
  while (pos + 16 <= buf.length) {
    const tag = buf.toString('latin1', pos, pos + 4);
    const comp = buf.readUInt32LE(pos + 4), raw = buf.readUInt32LE(pos + 8);
    pos += 16;
    const size = comp === 0 ? raw : comp;
    if (raw > 64 * 1024 * 1024 || pos + size > buf.length) throw new Error('bad chunk');
    const data = comp === 0 ? buf.subarray(pos, pos + size) : lz4(buf.subarray(pos, pos + size), raw);
    pos += size;
    if (tag.startsWith('END')) break;
    if (tag === 'INST') {
      const id = data.readUInt32LE(0);
      const len = data.readUInt32LE(4);
      const name = data.toString('utf8', 8, 8 + len);
      let p = 8 + len + 1;
      const count = data.readUInt32LE(p); p += 4;
      if (count > 20000) throw new Error('too many');
      let ref = 0;
      classes[id] = { name, refs: readInts(data, p, count).map(d => (ref += d)) };
    } else if (tag === 'PROP') {
      const id = data.readUInt32LE(0);
      const len = data.readUInt32LE(4);
      const prop = data.toString('utf8', 8, 8 + len);
      const type = data[8 + len];
      if (prop === 'Name' && type === 1 && classes[id]) {
        let p = 8 + len + 1;
        const list = [];
        for (let n = 0; n < classes[id].refs.length; n++) {
          const l = data.readUInt32LE(p); p += 4;
          list.push(data.toString('utf8', p, p + l)); p += l;
        }
        names[id] = list;
      }
    }
  }
  const items = [];
  Object.keys(classes).forEach(id => {
    classes[id].refs.forEach((r, n) => items.push({ cls: classes[id].name, name: (names[id] || [])[n] || classes[id].name }));
  });
  return items;
}

function parseXml(text) {
  const items = [];
  const re = /<Item class="([^"]+)"[^>]*>\s*<Properties>([\s\S]*?)<\/Properties>/g;
  let m;
  while ((m = re.exec(text)) && items.length < 20000) {
    const n = /<string name="Name">([\s\S]*?)<\/string>/.exec(m[2]);
    items.push({ cls: m[1], name: n ? n[1] : m[1] });
  }
  return items;
}

export function inspectRbxm(buf) {
  let items, format;
  const head = buf.toString('latin1', 0, 8);
  if (head === '<roblox!') {
    format = 'binary';
    items = parseBinary(buf);
  } else if (buf.toString('latin1', 0, 200).includes('<roblox')) {
    format = 'xml';
    items = parseXml(buf.toString('utf8'));
  } else {
    throw new Error('This is not a .rbxm / .rbxmx file');
  }
  const classes = {};
  items.forEach(i => { classes[i.cls] = (classes[i.cls] || 0) + 1; });
  const names = items.map(i => i.name);
  const has = n => names.includes(n);
  const parts = ['Head', 'Torso', 'Left Arm', 'Right Arm', 'Left Leg', 'Right Leg'];
  return {
    format,
    count: items.length,
    classes,
    names: items.slice(0, 80).map(i => i.cls + ': ' + i.name),
    humanoid: !!classes.Humanoid,
    r6: parts.every(has),
    r15: has('UpperTorso') && has('LowerTorso'),
    shirt: !!classes.Shirt,
    pants: !!classes.Pants,
    accessories: (classes.Accessory || 0) + (classes.Hat || 0),
  };
}
