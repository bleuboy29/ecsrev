import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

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
      'select id, username, password from public."user" where username = $1', [username]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).end();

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
