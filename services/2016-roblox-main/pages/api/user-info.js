import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
  const id = Number(req.query.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(404).end();
  try {
    const { rows } = await pool.query(
      `select id, username, description, created_at,
              (banned and (ban_until is null or ban_until > now())) as banned
       from public."user" where id = $1`, [id]);
    const u = rows[0];
    if (!u) return res.status(404).end();
    res.status(200).json({
      id: Number(u.id),
      name: u.username,
      displayName: u.username,
      description: u.description || '',
      created: u.created_at,
      isBanned: !!u.banned,
    });
  } catch (e) {
    console.error(e);
    res.status(500).end();
  }
}
