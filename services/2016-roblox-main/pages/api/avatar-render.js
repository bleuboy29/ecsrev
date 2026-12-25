// services/2016-roblox-main/pages/api/avatar-render.js
// GET  -> { stale, version, bodyColors, wearing }  (for the logged-in user)
// POST -> { version, render, headshot }  saves the PNGs the browser drew; only your own avatar
import { Pool } from 'pg';
import jwt from 'jsonwebtoken';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

export const config = { api: { bodyParser: { sizeLimit: '2mb' } } };

function getSession(req) {
  try { return jwt.verify(req.cookies.session, process.env.JWT_SECRET); } catch { return null; }
}

const PNG_PREFIX = 'data:image/png;base64,';
const MAX_B64 = 700 * 1024;     // per image
function validPng(s) {
  if (typeof s !== 'string' || !s.startsWith(PNG_PREFIX) || s.length > MAX_B64) return false;
  const b64 = s.slice(PNG_PREFIX.length);
  if (!/^[A-Za-z0-9+/=]+$/.test(b64)) return false;
  const buf = Buffer.from(b64.slice(0, 16), 'base64');
  return buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;   // real PNG signature
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const s = getSession(req);
  if (!s) return res.status(401).json({ error: 'unauthorized' });
  const uid = Number(s.id);
  try {
    await pool.query('insert into public.user_avatar (user_id) values ($1) on conflict do nothing', [uid]);

    if (req.method === 'GET') {
      const r = (await pool.query(
        'select body_colors, wearing, updated_at::text as v, (render_stale or render is null or headshot is null) as stale from public.user_avatar where user_id = $1', [uid])).rows[0];
      let colors = r.body_colors; if (typeof colors === 'string') { try { colors = JSON.parse(colors); } catch { colors = {}; } }
      const wearing = (r.wearing || []).map(Number);
      let shirt = null, pants = null, tshirt = null, hats = [];
      if (wearing.length) {
        // only bought items are drawn
        const rows = (await pool.query(
          `select i.id, i.type from public.catalog_items i join public.item_files f on f.item_id = i.id
           where i.id = any($1::int8[]) and i.type in ('Shirt', 'Pants', 'TShirt', 'Hat')
             and i.id in (select item_id from public.user_items where user_id = $2)`, [wearing, uid])).rows;
        const typeOf = new Map(rows.map(x => [Number(x.id), x.type]));
        wearing.forEach(id => { const t = typeOf.get(id); if (t === 'Shirt') shirt = id; else if (t === 'Pants') pants = id; else if (t === 'TShirt') tshirt = id; else if (t === 'Hat') hats.push(id); });   // the last one worn wins
      }
      return res.status(200).json({ stale: !!r.stale, version: r.v, bodyColors: colors || {}, wearing, shirt, pants, tshirt, hats });
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      if (!validPng(b.render) || !validPng(b.headshot)) return res.status(400).json({ error: 'bad image' });
      // only mark as fresh if the avatar was not changed again while the browser was drawing
      const r = await pool.query(
        'update public.user_avatar set render = $1, headshot = $2, render_stale = false where user_id = $3 and updated_at::text = $4',
        [b.render, b.headshot, uid, String(b.version || '')]);
      return res.status(200).json({ saved: r.rowCount > 0 });
    }
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    console.error('avatar-render:', e);
    return res.status(500).json({ error: 'server', detail: String(e && e.message || e) });   // only the logged-in owner sees this
  }
}
