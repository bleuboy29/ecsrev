// положить в: services/2016-roblox-main/pages/api/panel.js
import { Pool } from 'pg';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});
const COLUMNS = { id: 'id', username: 'username', created_at: 'created_at', robux: 'robux', tickets: 'tickets' };

export default async function handler(req, res) {
  let session;
  try {
    session = jwt.verify(req.cookies.session, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Please log in' });
  }
  try {
    const me = (await pool.query('select id, username, banned from public."user" where id = $1', [session.id])).rows[0];
    if (!me || me.banned || Number(me.id) !== 1 || me.username !== 'Syntax') {
      return res.status(403).json({ error: 'Owner only' });
    }

    if (req.method === 'GET') {
      const q = String(req.query.search || '');
      const column = COLUMNS[req.query.column] || 'id';
      const sort = req.query.sort === 'DESC' ? 'desc' : 'asc';
      const limit = Math.min(Number(req.query.limit) || 25, 100);
      const { rows } = await pool.query(
        `select id, username, created_at, last_online, robux, tickets, banned from public."user"
         where $1 = '' or username ilike '%' || $1 || '%' or id::text = $1
         order by ${column} ${sort} limit $2`, [q, limit]);
      return res.status(200).json({ me: me.username, users: rows });
    }

    if (req.method !== 'POST' || !String(req.headers['content-type']).startsWith('application/json')) {
      return res.status(405).end();
    }
    const { action, id, value, username } = req.body || {};

    if (action === 'create') {
      if (!/^[A-Za-z0-9_]{3,20}$/.test(username || '') || String(value || '').length < 8) {
        return res.status(400).json({ error: 'Name: 3-20 letters, password: 8+ characters' });
      }
      const exists = await pool.query('select 1 from public."user" where lower(username) = lower($1)', [username]);
      if (exists.rowCount) return res.status(400).json({ error: 'Name is taken' });
      await pool.query(
        `insert into public."user" (username, password, status, description) values ($1, $2, 1, '')`,
        [username, await bcrypt.hash(value, 10)]);
    } else if (action === 'robux' || action === 'tickets') {
      const amount = Number(value);
      if (!Number.isSafeInteger(amount)) return res.status(400).json({ error: 'Bad number' });
      await pool.query(`update public."user" set ${action} = greatest(0, ${action} + $1) where id = $2`, [amount, id]);
    } else if (action === 'ban' || action === 'unban') {
      if (Number(id) === Number(me.id)) return res.status(400).json({ error: 'You cannot ban yourself' });
      await pool.query('update public."user" set banned = $1 where id = $2', [action === 'ban', id]);
    } else {
      return res.status(400).json({ error: 'Unknown action' });
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
}
