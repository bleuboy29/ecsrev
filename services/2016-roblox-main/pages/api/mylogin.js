// services/2016-roblox-main/pages/api/mylogin.js  (заменить)
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(401).end();
  try {
    const { rows } = await pool.query(
      `select id, username, password, (banned and (ban_until is null or ban_until > now())) as banned, reg_ip_hash
       from public."user" where username = $1`, [username]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).end();

    // IP хранится только как хеш (его нельзя прочитать обратно, но можно сравнивать)
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const hash = ip ? crypto.createHash('sha256').update(ip + process.env.JWT_SECRET).digest('hex').slice(0, 16) : null;
    if (user.banned) return res.status(403).end();
    if (hash && (await pool.query('select 1 from public.banned_ips where hash = $1', [hash])).rowCount && Number(user.id) !== 1) {
      return res.status(403).end();
    }

    await pool.query(
      'update public."user" set last_online = now(), last_ip_hash = $2, reg_ip_hash = coalesce(reg_ip_hash, $2) where id = $1',
      [user.id, hash]);
    const token = jwt.sign({ id: Number(user.id), name: user.username },
      process.env.JWT_SECRET, { expiresIn: '7d' });
    res.setHeader('Set-Cookie',
      `session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`);
    res.status(200).end();
  } catch (e) {
    console.error(e);
    res.status(500).end();
  }
}
