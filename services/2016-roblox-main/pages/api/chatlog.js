// services/2016-roblox-main/pages/api/chatlog.js
import { Pool } from 'pg';
import crypto from 'crypto';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).end();

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const name = clean((body || {}).name, 40);
  const text = clean((body || {}).text, 300);
  const room = clean((body || {}).room, 6).toUpperCase();
  if (!name || !text || (room && !/^[A-Z2-9]{6}$/.test(room))) return res.status(400).end();

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const hash = crypto.createHash('sha256').update(ip + process.env.JWT_SECRET).digest('hex').slice(0, 16);
  try {
    const recent = await pool.query(
      `select count(*) c from public.chat_logs where ip_hash = $1 and created_at > now() - interval '10 seconds'`, [hash]);
    if (Number(recent.rows[0].c) >= 15) return res.status(429).end();
    await pool.query('insert into public.chat_logs (name, text, room, ip_hash) values ($1, $2, $3, $4)', [name, text, room, hash]);
    res.status(204).end();
  } catch (e) {
    console.error(e);
    res.status(500).end();
  }
}
