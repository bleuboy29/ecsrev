// services/2016-roblox-main/pages/api/item-image.js
// GET /api/item-image?id=123  ->  the PNG/JPG of a Shirt or Pants (Roblox template)
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

export default async function handler(req, res) {
  const id = Number(req.query.id);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(404).end();
  try {
    const r = (await pool.query(
      `select f.data from public.item_files f join public.catalog_items i on i.id = f.item_id
       where f.item_id = $1 and i.type in ('Shirt', 'Pants', 'TShirt')`, [id])).rows[0];
    if (!r || !r.data) return res.status(404).end();
    const d = Buffer.from(r.data);
    res.setHeader('Content-Type', d[0] === 0x89 ? 'image/png' : 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(200).send(d);
  } catch (e) {
    console.error('item-image:', e);
    return res.status(500).end();
  }
}
