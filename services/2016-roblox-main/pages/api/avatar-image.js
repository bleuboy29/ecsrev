// services/2016-roblox-main/pages/api/avatar-image.js
// GET /api/avatar-image?id=1&type=avatar|headshot  ->  PNG of the player (grey square until it is rendered)
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const GREY = '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420"><rect width="100%" height="100%" fill="#bbb"/></svg>';

export default async function handler(req, res) {
  const id = Number(req.query.id);
  const col = req.query.type === 'headshot' ? 'headshot' : 'render';
  try {
    if (Number.isSafeInteger(id) && id > 0) {
      const r = (await pool.query(`select ${col} as img from public.user_avatar where user_id = $1`, [id])).rows[0];
      if (r && r.img) {
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=60');
        return res.status(200).send(Buffer.from(String(r.img).replace(/^data:image\/png;base64,/, ''), 'base64'));
      }
    }
  } catch (e) { console.error(e); }
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=10');
  return res.status(200).send(GREY);
}
