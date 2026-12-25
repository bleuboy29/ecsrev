// services/2016-roblox-main/pages/api/catalog-items.js
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// Roblox AssetTypeIds. Body parts get their own types so they never look like accessories.
const ASSET_TYPE = {
  TShirt: 2, Hat: 8, Shirt: 11, Pants: 12, Face: 18, Gear: 19, Package: 32,
  Head: 17, Torso: 27, RightArm: 28, LeftArm: 29, LeftLeg: 30, RightLeg: 31,
};
const BODY_PARTS = ['Head', 'Torso', 'LeftArm', 'RightArm', 'LeftLeg', 'RightLeg'];
const BY_SUB = {
  accessories: ['Hat'], faces: ['Face'], shirt: ['Shirt'], pants: ['Pants'],
  clothing: ['Shirt', 'Pants', 'TShirt'], packages: ['Package'], teeshirt: ['TShirt'], heads: [],
};

function typesFor(category, subcategory) {
  const cat = String(category || '').toLowerCase();
  const sub = String(subcategory || '').toLowerCase();
  let types = null; // null = everything
  if (Object.prototype.hasOwnProperty.call(BY_SUB, sub)) types = BY_SUB[sub];
  else if (cat === 'gear' || cat === 'gears') types = ['Gear'];
  else if (cat === 'bodyparts') types = ['Face', 'Package'];
  if (cat === 'collectible' || cat === 'collectibles') types = [];
  return types;
}

const shape = r => ({
  id: Number(r.id),
  itemType: 'Asset',
  assetType: ASSET_TYPE[r.type] || 8,
  name: r.name,
  description: r.description || '',
  price: Number(r.price),
  priceTickets: null,
  currency: 1,
  isForSale: !BODY_PARTS.includes(r.type),
  productId: Number(r.id),
  itemRestrictions: [],
  genres: ['All'],
  creatorName: r.creator_name || 'Syntax',
  creatorType: 'User',
  creatorTargetId: Number(r.creator_id) || 1,
  favoriteCount: 0,
  createdAt: r.created_at,
  updatedAt: r.created_at,
  offsaleDeadline: null,
});

export default async function handler(req, res) {
  const op = String(req.query.op || '');
  try {
    if (op === 'search') {
      const limit = Math.min(Math.max(Number(req.query.limit) || 28, 1), 60);
      const offset = Math.max(Number(req.query.cursor) || 0, 0);
      const types = typesFor(req.query.category, req.query.subcategory);
      const keyword = String(req.query.keyword || '').slice(0, 60);
      // hidden = body parts of a package: reachable by link, never listed in the catalog
      const where = `coalesce(hidden, false) = false and ($1::text[] is null or type = any($1::text[])) and ($2 = '' or name ilike '%' || $2 || '%')`;
      if (types && types.length === 0) {
        return res.json({ data: [], nextPageCursor: null, previousPageCursor: null, _total: 0 });
      }
      const rows = (await pool.query(
        `select id from public.catalog_items where ${where} order by id desc limit $3 offset $4`,
        [types, keyword, limit, offset])).rows;
      const total = Number((await pool.query(`select count(*) c from public.catalog_items where ${where}`, [types, keyword])).rows[0].c);
      return res.json({
        data: rows.map(r => ({ id: Number(r.id), itemType: 'Asset' })),
        nextPageCursor: offset + limit < total ? String(offset + limit) : null,
        previousPageCursor: offset > 0 ? String(Math.max(offset - limit, 0)) : null,
        _total: total,
      });
    }
    if (op === 'details' && req.method === 'POST') {
      const ids = ((req.body || {}).ids || []).map(Number).filter(n => Number.isSafeInteger(n) && n > 0).slice(0, 100);
      if (!ids.length) return res.json({ data: [] });
      const rows = (await pool.query(
        // to_jsonb: works even before the creator_id column exists
        `select c.id, c.name, c.type, c.price, c.description, c.created_at, u.id as creator_id, u.username as creator_name
         from public.catalog_items c
         left join public."user" u on u.id = (to_jsonb(c)->>'creator_id')::bigint
         where c.id = any($1::int8[])`, [ids])).rows;
      return res.json({ data: rows.map(shape) });
    }
    return res.status(404).end();
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
}
