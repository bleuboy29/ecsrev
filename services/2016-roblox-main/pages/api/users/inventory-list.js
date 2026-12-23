// services/2016-roblox-main/pages/api/users/inventory-list.js
// Wardrobe list for the Character page:  GET /users/inventory/list-json?userId=&assetTypeId=&cursor=&itemsPerPage=
// For now every catalog item is free, so every player can wear every item of that type.
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const TYPE_BY_ID = { 8: 'Hat', 11: 'Shirt', 12: 'Pants', 18: 'Face', 19: 'Gear', 32: 'Package' };

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  const empty = { Data: { Items: [], nextPageCursor: null, previousPageCursor: null }, IsValid: true };
  try {
    const type = TYPE_BY_ID[Number(req.query.assetTypeId)];
    if (!type) return res.status(200).json(empty);
    const limit = Math.min(Math.max(Number(req.query.itemsPerPage) || 10, 1), 50);
    const offset = Math.max(Number(req.query.cursor) || 0, 0);
    const rows = (await pool.query(
      `select id, name, type from public.catalog_items where type = $1 and coalesce(hidden, false) = false
       order by id desc limit $2 offset $3`, [type, limit + 1, offset])).rows;
    const items = rows.slice(0, limit).map(r => ({ Item: { AssetId: Number(r.id), Name: r.name, AssetType: Number(req.query.assetTypeId) } }));
    return res.status(200).json({ Data: {
      Items: items,
      nextPageCursor: rows.length > limit ? String(offset + limit) : null,
      previousPageCursor: offset > 0 ? String(Math.max(offset - limit, 0)) : null,
    }, IsValid: true });
  } catch (e) {
    console.error(e);
    return res.status(200).json(empty);
  }
}
