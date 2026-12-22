// services/2016-roblox-main/pages/api/register.js
import { Pool } from 'pg';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const MAX_PER_HOUR = 3; // new accounts from one IP

export default async function handler(req, res) {
  if (req.method !== 'POST' || !String(req.headers['content-type']).startsWith('application/json')) return res.status(405).end();
  const bad = (msg, code = 400) => res.status(code).json({ error: msg });
  const username = String(req.body?.username || '');
  const password = String(req.body?.password || '');
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return bad('Username: 3-20 letters, digits or _');
  if (password.length < 8 || password.length > 72) return bad('Password: 8-72 characters');

  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const ipHash = crypto.createHmac('sha256', process.env.JWT_SECRET).update(ip).digest('hex');

  let db;
  try {
    db = await pool.connect();
    await db.query(`create table if not exists public.sx_reg_limit (ip text not null, at timestamptz not null default now())`);
    await db.query('alter table public.sx_reg_limit enable row level security');
    const hash = await bcrypt.hash(password, 10);

    await db.query('begin');
    // locks stop two parallel requests from passing the same checks
    await db.query('select pg_advisory_xact_lock(hashtext($1))', ['ip:' + ipHash]);
    await db.query('select pg_advisory_xact_lock(hashtext($1))', ['name:' + username.toLowerCase()]);
    const recent = await db.query(`select count(*) from public.sx_reg_limit where ip = $1 and at > now() - interval '1 hour'`, [ipHash]);
    if (Number(recent.rows[0].count) >= MAX_PER_HOUR) {
      await db.query('rollback');
      return bad('Too many accounts, try again later', 429);
    }
    if ((await db.query('select 1 from public."user" where lower(username) = lower($1)', [username])).rowCount) {
      await db.query('rollback');
      return bad('Name is taken');
    }
    const { rows } = await db.query(
      `insert into public."user" (username, password, status, description) values ($1, $2, 1, '') returning id`,
      [username, hash]);
    await db.query('insert into public.sx_reg_limit (ip) values ($1)', [ipHash]);
    await db.query('commit');

    // same cookie that /api/panel reads, so the player is logged in right away
    const token = jwt.sign({ id: Number(rows[0].id) }, process.env.JWT_SECRET, { expiresIn: '30d' });
    res.setHeader('Set-Cookie', `session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 24 * 3600}`);
    return res.json({ ok: true });
  } catch (e) {
    if (db) await db.query('rollback').catch(() => {});
    console.error(e);
    return bad('Server error', 500);
  } finally {
    if (db) db.release();
  }
}
