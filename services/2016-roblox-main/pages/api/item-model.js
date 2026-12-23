// services/2016-roblox-main/pages/api/item-model.js   (owner only - used by the admin panel to draw the picture)
// GET ?id=123          -> { obj, hasTexture, front }
// GET ?id=123&tex=1    -> the texture image
import { Pool } from 'pg';
import jwt from 'jsonwebtoken';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

export default async function handler(req, res) {
  try {
    const s = jwt.verify(req.cookies.session, process.env.JWT_SECRET);
    const me = (await pool.query('select id, username, banned from public."user" where id = $1', [s.id])).rows[0];
    if (!me || me.banned || Number(me.id) !== 1 || me.username !== 'Syntax') return res.status(403).end();
  } catch { return res.status(401).end(); }
  const id = Number(req.query.id);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(404).end();
  try {
    const r = (await pool.query('select obj, texture, front from public.item_models where item_id = $1', [id])).rows[0];
    if (!r) return res.status(404).end();
    res.setHeader('Cache-Control', 'no-store');
    if (req.query.tex) {
      if (!r.texture) return res.status(404).end();
      const d = Buffer.from(r.texture);
      res.setHeader('Content-Type', d[0] === 0x89 ? 'image/png' : 'image/jpeg');
      return res.status(200).send(d);
    }
    return res.json({ obj: r.obj, hasTexture: !!r.texture, front: r.front || '-z' });
  } catch (e) {
    console.error('item-model:', e);
    return res.status(500).end();
  }
}
