import { Pool } from 'pg';
import jwt from 'jsonwebtoken';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

function getSession(req) {
  try {
    return jwt.verify(req.cookies.session, process.env.JWT_SECRET);
  } catch {
    return null;
  }
}

async function findUser(id) {
  const { rows } = await pool.query(
    'select id, username from public."user" where id = $1', [id]);
  if (!rows[0]) return null;
  return { id: Number(rows[0].id), name: rows[0].username, displayName: rows[0].username };
}

export default async function handler(req, res) {
  const route = [].concat(req.query.path || []).join('/');
  const notFound = () => res.status(404).json({ errors: [{ code: 0, message: 'Not found' }] });

  try {
    // кто сейчас вошёл
    if (req.method === 'GET' && route === 'users/v1/users/authenticated') {
      const session = getSession(req);
      const user = session && await findUser(session.id);
      if (!user) return res.status(401).json({ errors: [{ code: 0, message: 'Unauthorized' }] });
      return res.json(user);
    }

    // пользователь по ID
    const match = route.match(/^users\/v1\/users\/(\d+)$/);
    if (req.method === 'GET' && match) {
      const user = await findUser(match[1]);
      return user ? res.json(user) : notFound();
    }

    // выход
    if (req.method === 'POST' && route === 'auth/v2/logout') {
      res.setHeader('Set-Cookie', 'session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
      return res.status(200).json({});
    }

    console.log('API not implemented:', req.method, route);
    return notFound();
  } catch (e) {
    console.error(e);
    return res.status(500).json({ errors: [{ code: 0, message: 'Server error' }] });
  }
}
