// services/2016-roblox-main/lib/rbxmAssets.js
// Finds which mesh / texture a hat (.rbxm binary or .rbxmx xml) uses, downloads them ONCE from Roblox.
import { inflateLz4 } from './rbxmLz4';

const ID_RE = /(?:rbxassetid:\/\/|[?&]id=|\/asset\/\?id=|assetId=)(\d{3,})/i;
const isMeshProp = n => /^mesh(id|content)$/i.test(n);          // old Studio: MeshId,  new Studio: MeshContent
const isTexProp = n => /^texture(id|content)$/i.test(n);        // old Studio: TextureId / TextureID,  new Studio: TextureContent
const MESH_CLASSES = ['SpecialMesh', 'MeshPart', 'FileMesh'];

const idFrom = s => { const m = ID_RE.exec(String(s)) || /^(\d{3,})$/.exec(String(s).trim()); return m ? m[1] : null; };

function fromXml(text) {
  const out = { meshId: null, textureId: null };
  const re = /<Item class="([^"]+)"[^>]*>\s*<Properties>([\s\S]*?)<\/Properties>/g;
  let m;
  while ((m = re.exec(text))) {
    if (!MESH_CLASSES.includes(m[1])) continue;
    const pr = /<(Content|string)\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g;     // <Content name="MeshContent"><uri>...</uri></Content>
    let x;
    while ((x = pr.exec(m[2]))) {
      const id = idFrom(x[3].replace(/<[^>]+>/g, ''));
      if (!id) continue;
      if (isMeshProp(x[2]) && !out.meshId) out.meshId = id;
      if (isTexProp(x[2]) && !out.textureId) out.textureId = id;
    }
  }
  return out;
}

function fromBinary(buf) {
  const out = { meshId: null, textureId: null };
  const classes = {};
  let pos = 32;
  while (pos + 16 <= buf.length) {
    const tag = buf.toString('latin1', pos, pos + 4);
    const comp = buf.readUInt32LE(pos + 4), raw = buf.readUInt32LE(pos + 8);
    pos += 16;
    const size = comp === 0 ? raw : comp;
    if (raw > 64 * 1024 * 1024 || pos + size > buf.length) throw new Error('bad chunk');
    const data = comp === 0 ? buf.subarray(pos, pos + size) : inflateLz4(buf.subarray(pos, pos + size), raw);
    pos += size;
    if (tag.startsWith('END')) break;
    if (tag === 'INST') {
      const id = data.readUInt32LE(0), len = data.readUInt32LE(4);
      classes[id] = data.toString('utf8', 8, 8 + len);
    } else if (tag === 'PROP') {
      const id = data.readUInt32LE(0), len = data.readUInt32LE(4);
      const prop = data.toString('utf8', 8, 8 + len);
      if (!MESH_CLASSES.includes(classes[id])) continue;
      const isMesh = isMeshProp(prop), isTex = isTexProp(prop);
      if (!isMesh && !isTex) continue;
      const found = idFrom(data.toString('latin1', 9 + len));      // strings are stored as plain text, so a search is enough
      if (found && isMesh && !out.meshId) out.meshId = found;
      if (found && isTex && !out.textureId) out.textureId = found;
    }
  }
  return out;
}

export function findHatAssets(buf) {
  if (buf.toString('latin1', 0, 8) === '<roblox!') return fromBinary(buf);
  return fromXml(buf.toString('utf8'));
}

// downloads one asset (public ones only). Returns a Buffer or throws.
export async function downloadAsset(id) {
  const urls = [
    `https://assetdelivery.roblox.com/v1/asset/?id=${id}`,
    `https://www.roblox.com/asset/?id=${id}`,
  ];
  let last = 'no answer';
  for (const url of urls) {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3500);
      const r = await fetch(url, { redirect: 'follow', signal: ctl.signal, headers: { 'User-Agent': 'Roblox/WinInet' } });
      clearTimeout(t);
      if (!r.ok) { last = 'HTTP ' + r.status; continue; }
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length && b.length < 6 * 1024 * 1024) return b;
      last = 'bad size';
    } catch (e) { last = e.message || String(e); }
  }
  throw new Error('Cannot download asset ' + id + ' (' + last + ')');
}
