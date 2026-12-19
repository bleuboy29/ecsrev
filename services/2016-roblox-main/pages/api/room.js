import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 3,
});

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
const MAX_PLAYERS = 10;

function makeCode() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CHARS.charAt(Math.floor(Math.random() * CHARS.length));
  }
  return code;
}

function parseBody(req) {
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return req.body || {};
}

// Комнаты браузерного клиента.
// GET  /api/room?placeId=1[&code=ABC123][&exclude=ABC123]  -> { code, host }
//   host=false: комната живая, заходи в неё; host=true: комнаты нет, создай её сам с этим кодом
// POST /api/room { placeId, code, players }                -> хост подтверждает, что комната жива
// POST /api/room { placeId, code, action: 'close' }        -> хост закрыл комнату
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).end();

  const input = req.method === 'POST' ? parseBody(req) : req.query;
  const placeId = Number(input.placeId);
  if (!Number.isInteger(placeId) || placeId <= 0) return res.status(400).json({ error: 'bad placeId' });

  const code = String(input.code || '').toUpperCase();
  const exclude = String(input.exclude || '').toUpperCase();
  if (code && !CODE_RE.test(code)) return res.status(400).json({ error: 'bad code' });

  const client = await pool.connect();
  try {
    await client.query('begin');
    // один запрос за раз на игру: так два игрока одновременно не создадут две комнаты
    await client.query('select pg_advisory_xact_lock($1)', [placeId]);
    // комнаты без сигнала от хоста дольше 25 секунд считаются мёртвыми
    await client.query("delete from public.browser_room where last_seen < now() - interval '25 seconds'");

    if (req.method === 'POST') {
      if (!code) {
        await client.query('rollback');
        return res.status(400).json({ error: 'code required' });
      }
      if (input.action === 'close') {
        await client.query('delete from public.browser_room where place_id = $1 and code = $2', [placeId, code]);
      } else {
        const players = Math.min(Math.max(Number(input.players) || 1, 1), MAX_PLAYERS);
        await client.query(
          `insert into public.browser_room (place_id, code, players)
           values ($1, $2, $3)
           on conflict (place_id, code) do update set last_seen = now(), players = excluded.players`,
          [placeId, code, players]);
      }
      await client.query('commit');
      return res.status(200).json({ ok: true });
    }

    // GET
    if (code && code !== exclude) {
      const found = await client.query(
        'select code from public.browser_room where place_id = $1 and code = $2', [placeId, code]);
      if (found.rows[0]) {
        await client.query('commit');
        return res.status(200).json({ code, host: false });
      }
      // такой комнаты нет (ссылка старая): этот игрок становится хостом с тем же кодом
      await client.query('insert into public.browser_room (place_id, code, players) values ($1, $2, 1)', [placeId, code]);
      await client.query('commit');
      return res.status(200).json({ code, host: true });
    }

    // кода нет (или комната полная): ищем живую комнату, где есть место
    const open = await client.query(
      `select code from public.browser_room
       where place_id = $1 and players < $2 and code <> $3
       order by players desc, created_at asc
       limit 1`, [placeId, MAX_PLAYERS, exclude]);
    if (open.rows[0]) {
      await client.query('commit');
      return res.status(200).json({ code: open.rows[0].code, host: false });
    }

    // живых комнат нет: создаём новую
    for (let i = 0; i < 10; i++) {
      const fresh = makeCode();
      const ins = await client.query(
        `insert into public.browser_room (place_id, code, players) values ($1, $2, 1)
         on conflict do nothing returning code`, [placeId, fresh]);
      if (ins.rows[0]) {
        await client.query('commit');
        return res.status(200).json({ code: fresh, host: true });
      }
    }
    await client.query('rollback');
    return res.status(500).json({ error: 'could not create room' });
  } catch (e) {
    try { await client.query('rollback'); } catch {}
    console.error(e);
    return res.status(500).json({ error: 'server error' });
  } finally {
    client.release();
  }
}
