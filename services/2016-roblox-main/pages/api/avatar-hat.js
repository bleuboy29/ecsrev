// GET /api/avatar-hat?id=123  ->  { obj, texture, place }  (everything the browser needs to put a hat on the avatar)
import { Pool } from 'pg';
import { findHatPlacement } from '../../lib/rbxmHat';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

// Old meshes (version 1.xx: three separate vertices for every face) keep the texture V the other way up,
// so lib/robloxMesh.js saved them upside down. Turn it back here, no need to download the model again.
function fixUv(obj) {
  const lines = obj.split('\n');
  const verts = lines.filter(l => l.startsWith('v ')).length;
  const faces = lines.filter(l => l.startsWith('f ')).length;
  if (verts !== faces * 3) return obj;
  return lines.map(l => {
    if (!l.startsWith('vt ')) return l;
    const [, u, v] = l.split(' ');
    return `vt ${u} ${1 - Number(v)}`;
  }).join('\n');
}

export default async function handler(req, res) {
  const id = Number(req.query.id);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(404).end();
  try {
    const r = (await pool.query(
      `select m.obj, m.texture, f.data from public.item_models m
       join public.item_files f on f.item_id = m.item_id
       join public.catalog_items i on i.id = m.item_id
       where m.item_id = $1 and i.type = 'Hat'`, [id])).rows[0];
    if (!r) return res.status(404).end();
    let texture = null;
    if (r.texture) {
      const t = Buffer.from(r.texture);
      texture = `data:image/${t[0] === 0x89 ? 'png' : 'jpeg'};base64,${t.toString('base64')}`;
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ obj: fixUv(r.obj), texture, place: findHatPlacement(Buffer.from(r.data)) });
  } catch (e) {
    console.error('avatar-hat:', e);
    return res.status(500).end();
  }
}
