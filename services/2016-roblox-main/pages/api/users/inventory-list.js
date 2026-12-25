// services/2016-roblox-main/pages/api/users/inventory-list.js
// Wardrobe list for the Character page:  GET /users/inventory/list-json?userId=&assetTypeId=&cursor=&itemsPerPage=
// Only the items the logged-in player has bought (public.user_items) are listed.
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const TYPE_BY_ID = { 2: 'TShirt', 8: 'Hat', 11: 'Shirt', 12: 'Pants', 18: 'Face', 19: 'Gear', 32: 'Package' };

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  const empty = { Data: { Items: [], nextPageCursor: null, previousPageCursor: null }, IsValid: true };
  try {
    const type = TYPE_BY_ID[Number(req.query.assetTypeId)];
    if (!type) return res.status(200).json(empty);
    let me;
    try { me = Number(jwt.verify(req.cookies.session, process.env.JWT_SECRET).id); } catch { return res.status(200).json(empty); }
    const limit = Math.min(Math.max(Number(req.query.itemsPerPage) || 10, 1), 50);
    const offset = Math.max(Number(req.query.cursor) || 0, 0);
    const rows = (await pool.query(
      `select i.id, i.name, i.type from public.catalog_items i
       join public.user_items u on u.item_id = i.id and u.user_id = $4
       where i.type = $1 and coalesce(i.hidden, false) = false
       order by u.id desc limit $2 offset $3`, [type, limit + 1, offset, me])).rows;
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
