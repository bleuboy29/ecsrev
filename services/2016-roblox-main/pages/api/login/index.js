import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).send('Missing username or password');

  try {
    const { rows } = await pool.query(
      'select id, username, password, banned from public."user" where username = $1',
      [username]
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).send('Invalid username or password');
    }
    if (user.banned) return res.status(403).send('Account banned');

    await pool.query('update public."user" set last_online = now() where id = $1', [user.id]);

    // Кука для APK
    res.setHeader('Set-Cookie', `.ROBLOSECURITY=${user.id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`);
    return res.status(200).send('OK');
  } catch (e) {
    console.error(e);
    return res.status(500).send('Server error');
  }
}
