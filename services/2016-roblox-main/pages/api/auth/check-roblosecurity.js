import { Pool } from 'pg';
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
  const cookie = req.headers.cookie || '';
  const match = cookie.match(/\.ROBLOSECURITY=([^;]+)/);
  if (!match) return res.status(401).json({ error: 'No cookie' });

  const userId = Number(match[1]);
  const { rows } = await pool.query(
    'select id, username from public."user" where id = $1',
    [userId]
  );
  if (!rows[0]) return res.status(401).json({ error: 'User not found' });

  return res.status(200).json({
    UserID: rows[0].id,
    Username: rows[0].username,
  });
}
