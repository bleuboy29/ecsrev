// Item page API: buy, owned copies, favourites, comments, recommendations.
// Used from pages/api/apisite/[...path].js:  if (await handleShop(route, req, res, { pool, getSession })) return;

let ready = null;
function ensureTables(pool) {                       // the tables are created on the first request
  if (!ready) {
    ready = pool.query(`
      create table if not exists public.user_items (
        id bigserial primary key, user_id bigint not null, item_id bigint not null,
        created_at timestamptz not null default now(), unique (user_id, item_id));
      create table if not exists public.item_favorites (
        user_id bigint not null, item_id bigint not null, primary key (user_id, item_id));
      create table if not exists public.item_comments (
        id bigserial primary key, item_id bigint not null, user_id bigint not null, text text not null,
        created_at timestamptz not null default now());
    `).catch(e => { ready = null; throw e; });
  }
  return ready;
}

const NOT_FOR_SALE = ['Head', 'Torso', 'LeftArm', 'RightArm', 'LeftLeg', 'RightLeg'];
const PAGE = 10;

export async function handleShop(route, req, res, { pool, getSession }) {
  const buy = route.match(/^economy\/v1\/purchases\/products\/(\d+)$/);
  const owned = route.match(/^inventory\/v1\/users\/(\d+)\/items\/Asset\/(\d+)$/);
  const fav = route.match(/^catalog\/v1\/favorites\/users\/(\d+)\/assets\/(\d+)\/favorite$/);
  const rec = route.match(/^catalog\/v1\/recommendations\/asset\/(\d+)$/);
  const isComments = route === 'comments/get-json' || route === 'comments/post';
  if (!buy && !owned && !fav && !rec && !isComments) return false;

  const json = (code, body) => { res.status(code).json(body); return true; };
  const q = (text, args) => pool.query(text, args);
  const session = getSession(req);
  const me = session ? Number(session.id) : null;
  // changing something needs a login and a JSON request (another website cannot send one with our cookie)
  const canWrite = me && (req.method === 'DELETE' || String(req.headers['content-type'] || '').includes('application/json') || !!fav);
  res.setHeader('Cache-Control', 'no-store');
  await ensureTables(pool);

  if (owned && req.method === 'GET') {
    const rows = (await q('select id from public.user_items where user_id = $1 and item_id = $2', [owned[1], owned[2]])).rows;
    return json(200, { data: rows.map(r => ({ instanceId: Number(r.id) })) });
  }

  if (buy && req.method === 'POST') {
    if (!canWrite) return json(401, { errors: [{ code: 0, message: 'Unauthorized' }] });
    const id = Number(buy[1]);
    const client = await pool.connect();
    const stop = async reason => { await client.query('rollback'); return json(200, { purchased: false, reason }); };
    try {
      await client.query('begin');
      const item = (await client.query('select name, type, price, coalesce(hidden, false) as hidden from public.catalog_items where id = $1', [id])).rows[0];
      if (!item || item.hidden || NOT_FOR_SALE.includes(item.type)) return await stop('NotForSale');
      const price = Number(item.price);
      if (Number((req.body || {}).expectedPrice) !== price) return await stop('PriceChanged');
      const added = await client.query('insert into public.user_items (user_id, item_id) values ($1, $2) on conflict do nothing returning id', [me, id]);
      if (!added.rowCount) return await stop('AlreadyOwned');
      if (price > 0) {
        const paid = await client.query('update public."user" set robux = robux - $1 where id = $2 and robux >= $1', [price, me]);
        if (!paid.rowCount) return await stop('InsufficientFunds');
        await client.query('insert into public.transactions (user_id, currency, amount, reason) values ($1, $2, $3, $4)',
          [me, 'robux', -price, 'Bought ' + item.name + ' (#' + id + ')']);
      }
      await client.query('commit');
      return json(200, { purchased: true });
    } catch (e) {
      await client.query('rollback');
      throw e;
    } finally {
      client.release();
    }
  }

  if (fav) {
    const userId = Number(fav[1]), itemId = Number(fav[2]);
    if (req.method === 'GET') {
      const r = await q('select 1 from public.item_favorites where user_id = $1 and item_id = $2', [userId, itemId]);
      return json(200, r.rowCount ? { assetId: itemId, userId } : null);
    }
    if (me !== userId) return json(401, { errors: [{ code: 0, message: 'Unauthorized' }] });
    if (req.method === 'POST') await q('insert into public.item_favorites (user_id, item_id) values ($1, $2) on conflict do nothing', [me, itemId]);
    if (req.method === 'DELETE') await q('delete from public.item_favorites where user_id = $1 and item_id = $2', [me, itemId]);
    return json(200, {});
  }

  if (route === 'comments/get-json' && req.method === 'GET') {
    const start = Math.max(Number(req.query.startIndex) || 0, 0);
    const rows = (await q(
      `select c.id, c.text, c.user_id, c.created_at, u.username from public.item_comments c
       join public."user" u on u.id = c.user_id where c.item_id = $1
       order by c.id desc limit $2 offset $3`, [Number(req.query.assetId) || 0, PAGE, start])).rows;
    return json(200, { MaxRows: PAGE, Comments: rows.map(r => ({
      Id: Number(r.id), Text: r.text, AuthorId: Number(r.user_id), AuthorName: r.username,
      PostedDate: new Date(r.created_at).toISOString(),
    })) });
  }

  if (route === 'comments/post' && req.method === 'POST') {
    if (!canWrite) return json(401, { errors: [{ code: 0, message: 'Unauthorized' }] });
    const text = String((req.body || {}).text || '').trim();
    const itemId = Number((req.body || {}).assetId) || 0;
    if (!text || text.length > 200) return json(200, { ErrorCode: 'Moderated' });
    if (!(await q('select 1 from public.catalog_items where id = $1', [itemId])).rowCount) return json(404, { errors: [{ code: 0, message: 'No such item' }] });
    const recent = await q(`select 1 from public.item_comments where user_id = $1 and created_at > now() - interval '15 seconds'`, [me]);
    if (recent.rowCount) return json(200, { ErrorCode: 'FloodedGlobally' });
    await q('insert into public.item_comments (item_id, user_id, text) values ($1, $2, $3)', [itemId, me, text]);
    return json(200, { success: true });
  }

  if (rec && req.method === 'GET') {
    const limit = Math.min(Math.max(Number(req.query.numItems) || 10, 1), 20);
    const rows = (await q(
      `select c.id, c.name, u.id as creator_id, u.username as creator_name from public.catalog_items c
       left join public."user" u on u.id = (to_jsonb(c)->>'creator_id')::bigint
       where coalesce(c.hidden, false) = false and c.id <> $1
       and c.type = (select type from public.catalog_items where id = $1) order by random() limit $2`,
      [Number(req.query.contextAssetId) || 0, limit])).rows;
    return json(200, { data: rows.map(r => ({
      item: { assetId: Number(r.id), name: r.name },
      creator: { creatorId: Number(r.creator_id) || 1, creatorType: 'User', name: r.creator_name || 'Syntax' },
    })) });
  }
  return false;
}
