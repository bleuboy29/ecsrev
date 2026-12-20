import { Pool } from 'pg';
import jwt from 'jsonwebtoken';
import { collectPayout } from '../../lib/membership';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
  let user;
  try {
    user = jwt.verify(req.cookies.session, process.env.JWT_SECRET);
  } catch {
    return res.status(401).end();
  }
  try {
    // выплаты Builders Club (если таблицы ещё нет, баланс всё равно покажется)
    try { await collectPayout(pool, Number(user.id)); } catch (e) { console.error('payout', e.message); }
    const { rows } = await pool.query(
      'select robux, tickets from public."user" where id = $1', [user.id]);
    if (!rows[0]) return res.status(404).end();
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ robux: Number(rows[0].robux), tickets: Number(rows[0].tickets) });
  } catch (e) {
    console.error(e);
    res.status(500).end();
  }
}
