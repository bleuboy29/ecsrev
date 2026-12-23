// Reads from a hat file (.rbxm binary or .rbxmx xml) HOW the hat sits on the head:
// mesh Scale / Offset and the attachment (old hats: AttachmentPoint, new accessories: *Attachment).
import { inflateLz4 } from './rbxmLz4';

const HEAD_ATTACHMENTS = {
  HatAttachment: [0, 0.6, 0], HairAttachment: [0, 0.6, 0],
  FaceFrontAttachment: [0, 0, -0.6], FaceCenterAttachment: [0, 0, 0],
};
const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1];   // row-major

// Roblox binary floats: bytes of all values are interleaved, sign bit is moved to the end
function floats(d, p, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const raw = ((d[p + i] << 24) | (d[p + n + i] << 16) | (d[p + 2 * n + i] << 8) | d[p + 3 * n + i]) >>> 0;
    const b = Buffer.alloc(4);
    b.writeUInt32BE(((raw >>> 1) | (raw << 31)) >>> 0);
    out.push(b.readFloatBE(0));
  }
  return out;
}
const vectors = (d, p, n) => {
  const x = floats(d, p, n), y = floats(d, p + 4 * n, n), z = floats(d, p + 8 * n, n);
  return x.map((_, i) => [x[i], y[i], z[i]]);
};
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]];
function rotationFromId(id) {                    // short form for axis-aligned rotations
  const r = AXES[Math.floor((id - 1) / 6)], u = AXES[(id - 1) % 6];
  const b = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]];
  return [r[0], u[0], b[0], r[1], u[1], b[1], r[2], u[2], b[2]];
}
function cframes(d, p, n) {
  const rots = [];
  for (let i = 0; i < n; i++) {
    const id = d[p++];
    if (id) rots.push(rotationFromId(id));
    else { const m = []; for (let k = 0; k < 9; k++, p += 4) m.push(d.readFloatLE(p)); rots.push(m); }
  }
  return vectors(d, p, n).map((pos, i) => ({ pos, rot: rots[i] }));
}

// -> [{ cls, props: { Name, Scale, Offset, CFrame, ... } }]
function readBinary(buf) {
  const classes = {};
  let pos = 32;
  while (pos + 16 <= buf.length) {
    const tag = buf.toString('latin1', pos, pos + 4);
    const comp = buf.readUInt32LE(pos + 4), raw = buf.readUInt32LE(pos + 8);
    pos += 16;
    const size = comp || raw;
    if (raw > 64 * 1024 * 1024 || pos + size > buf.length) throw new Error('bad chunk');
    const d = Buffer.from(comp ? inflateLz4(buf.subarray(pos, pos + size), raw) : buf.subarray(pos, pos + size));
    pos += size;
    if (tag.startsWith('END')) break;
    if (tag === 'INST') {
      const id = d.readUInt32LE(0), len = d.readUInt32LE(4), count = d.readUInt32LE(9 + len);
      if (count > 20000) throw new Error('too many instances');
      const cls = d.toString('utf8', 8, 8 + len);
      classes[id] = Array.from({ length: count }, () => ({ cls, props: {} }));
    } else if (tag === 'PROP') {
      const list = classes[d.readUInt32LE(0)];
      if (!list) continue;
      const len = d.readUInt32LE(4), name = d.toString('utf8', 8, 8 + len), type = d[8 + len], n = list.length;
      let p = 9 + len, values = null;
      if (type === 0x01) {
        values = list.map(() => { const l = d.readUInt32LE(p); const s = d.toString('utf8', p + 4, p + 4 + l); p += 4 + l; return s; });
      } else if (type === 0x0e) values = vectors(d, p, n);
      else if (type === 0x10) values = cframes(d, p, n);
      if (values) list.forEach((inst, i) => { inst.props[name] = values[i]; });
    }
  }
  return Object.values(classes).flat();
}

function readXml(text) {
  const out = [];
  const re = /<Item class="([^"]+)"[^>]*>\s*<Properties>([\s\S]*?)<\/Properties>/g;
  let m;
  while ((m = re.exec(text))) {
    const props = {};
    const pr = /<(string|Vector3|CoordinateFrame)\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g;
    let x;
    while ((x = pr.exec(m[2]))) {
      const get = k => { const r = new RegExp(`<${k}>([^<]*)</${k}>`).exec(x[3]); return r ? Number(r[1]) : 0; };
      if (x[1] === 'string') props[x[2]] = x[3];
      else if (x[1] === 'Vector3') props[x[2]] = [get('X'), get('Y'), get('Z')];
      else props[x[2]] = {
        pos: [get('X'), get('Y'), get('Z')],
        rot: ['R00', 'R01', 'R02', 'R10', 'R11', 'R12', 'R20', 'R21', 'R22'].map(get),
      };
    }
    out.push({ cls: m[1], props });
  }
  return out;
}

export function findHatPlacement(buf) {
  const list = buf.toString('latin1', 0, 8) === '<roblox!' ? readBinary(buf) : readXml(buf.toString('utf8'));
  let scale = [1, 1, 1], offset = [0, 0, 0];
  const mesh = list.find(i => i.cls === 'SpecialMesh' || i.cls === 'FileMesh');
  const part = list.find(i => i.cls === 'MeshPart');
  if (mesh) {
    scale = mesh.props.Scale || scale;
    offset = mesh.props.Offset || offset;
  } else if (part && part.props.size && part.props.InitialSize) {
    scale = part.props.size.map((v, i) => (part.props.InitialSize[i] ? v / part.props.InitialSize[i] : 1));
  }
  const center = !mesh && !!part;               // Roblox centres a MeshPart's mesh on the part
  const att = list.find(i => i.cls === 'Attachment' && HEAD_ATTACHMENTS[i.props.Name]);
  if (att && att.props.CFrame) {
    return { center, scale, offset, head: HEAD_ATTACHMENTS[att.props.Name], pos: att.props.CFrame.pos, rot: att.props.CFrame.rot };
  }
  const hat = list.find(i => (i.cls === 'Hat' || i.cls === 'Accessory' || i.cls === 'Accoutrement') && i.props.AttachmentPoint);
  const cf = hat ? hat.props.AttachmentPoint : { pos: [0, 0, 0], rot: IDENTITY };
  return { center, scale, offset, head: [0, 0.5, 0], pos: cf.pos, rot: cf.rot };
}
