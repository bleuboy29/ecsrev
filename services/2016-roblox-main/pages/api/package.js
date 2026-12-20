// services/2016-roblox-main/pages/api/package.js
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET') return res.status(405).end();
  const id = Number(req.query.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(404).end();
  try {
    const { rows } = await pool.query(
      `select f.filename, f.data from public.item_files f
       join public.catalog_items i on i.id = f.item_id where f.item_id = $1`, [id]);
    if (!rows[0]) return res.status(404).end();
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="' + rows[0].filename.replace(/[^A-Za-z0-9._-]/g, '_') + '"');
    res.status(200).send(rows[0].data);
  } catch (e) {
    console.error(e);
    res.status(500).end();
  }
}
