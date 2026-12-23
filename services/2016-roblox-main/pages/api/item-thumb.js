// services/2016-roblox-main/pages/api/item-thumb.js
// GET /api/item-thumb?id=123  ->  the PNG render of a catalog item (saved from the admin panel)
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

export default async function handler(req, res) {
  const id = Number(req.query.id);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(404).end();
  try {
    const r = (await pool.query('select png from public.item_thumbs where item_id = $1', [id])).rows[0];
    if (!r || !r.png) return res.status(404).end();
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(200).send(Buffer.from(r.png));
  } catch (e) {
    console.error('item-thumb:', e);
    return res.status(500).end();
  }
}
