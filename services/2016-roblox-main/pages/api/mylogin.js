import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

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
      'select password from public."user" where username = $1', [username]);
    const ok = rows[0] && await bcrypt.compare(password, rows[0].password);
    res.status(ok ? 200 : 401).end();
  } catch (e) {
    console.error(e);
    res.status(500).end();
  }
}
