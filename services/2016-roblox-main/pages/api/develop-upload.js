// User uploads of Shirt / Pants / T-Shirt from the Develop page.
// GET ?type=11 -> my items of that type.  POST {name, assetType, file, thumb} -> creates the item.
import { Pool } from 'pg';
import jwt from 'jsonwebtoken';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };

const TYPES = { 2: 'TShirt', 11: 'Shirt', 12: 'Pants' };
const PRICE = 5;          // price of a new item in Robux
const MAX_ITEMS = 100;    // per user

let ready = null;
function ensure() {
  if (!ready) ready = pool.query('alter table public.catalog_items add column if not exists creator_id bigint')
    .catch(e => { ready = null; throw e; });
  return ready;
}
const fail = (res, code, message) => res.status(code).json({ error: message });
const isPng = d => d.length > 24 && d.readUInt32BE(0) === 0x89504e47;
const isJpg = d => d.length > 3 && d[0] === 0xff && d[1] === 0xd8 && d[2] === 0xff;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  let me;
  try { me = Number(jwt.verify(req.cookies.session, process.env.JWT_SECRET).id); } catch { return fail(res, 401, 'Log in first'); }
  try {
    await ensure();
    if (req.method === 'GET') {
      const rows = (await pool.query('select id, name from public.catalog_items where creator_id = $1 and type = $2 order by id desc limit 100',
        [me, TYPES[Number(req.query.type)] || ''])).rows;
      return res.json({ data: rows.map(r => ({ id: Number(r.id), name: r.name })) });
    }
    // only JSON: another website cannot send it with our cookie
    if (req.method !== 'POST' || !String(req.headers['content-type']).includes('application/json')) return fail(res, 405, 'Bad request');
    const b = req.body || {};
    const type = TYPES[Number(b.assetType)];
    const name = String(b.name || '').trim().slice(0, 50);
    if (!type || !name) return fail(res, 400, 'Name is required');
    const file = Buffer.from(String(b.file || ''), 'base64');
    if (!isPng(file) && !isJpg(file)) return fail(res, 400, 'Only PNG or JPG images are allowed');
    if (file.length > 1500000) return fail(res, 400, 'Image must be under 1.5 MB');
    const thumb = Buffer.from(String(b.thumb || ''), 'base64');
    if (!isPng(thumb) || thumb.length > 700000) return fail(res, 400, 'Bad preview image');

    const client = await pool.connect();
    try {
      await client.query('begin');
      const n = (await client.query('select count(*)::int as c from public.catalog_items where creator_id = $1', [me])).rows[0].c;
      if (n >= MAX_ITEMS) { await client.query('rollback'); return fail(res, 400, 'Item limit reached'); }
      const id = (await client.query('insert into public.catalog_items (name, type, price, creator_id) values ($1, $2, $3, $4) returning id',
        [name, type, PRICE, me])).rows[0].id;
      await client.query('insert into public.item_files (item_id, filename, size, data, summary) values ($1, $2, $3, $4, $5)',
        [id, isPng(file) ? 'clothing.png' : 'clothing.jpg', file.length, file, JSON.stringify({ kind: 'clothing' })]);
      await client.query('insert into public.item_thumbs (item_id, png) values ($1, $2)', [id, thumb]);
      // the creator owns the item (shopApi creates this table on its first request)
      await client.query('create table if not exists public.user_items (id bigserial primary key, user_id bigint not null, item_id bigint not null, created_at timestamptz not null default now(), unique (user_id, item_id))');
      await client.query('insert into public.user_items (user_id, item_id) values ($1, $2) on conflict do nothing', [me, id]);
      await client.query('commit');
      return res.json({ id: Number(id) });
    } catch (e) {
      await client.query('rollback');
      throw e;
    } finally {
      client.release();
    }
  } catch (e) {
    console.error('develop-upload:', e);
    return fail(res, 500, 'Server error');
  }
}
