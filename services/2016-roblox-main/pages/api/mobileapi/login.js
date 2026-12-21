import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ errors: [{ code: 1, message: 'Missing credentials' }] });
  }

  try {
    const { rows } = await pool.query(
      'select id, username, password, banned from public."user" where username = $1',
      [username]
    );
    const user = rows[0];

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ errors: [{ code: 1, message: 'Invalid username or password' }] });
    }
    if (user.banned) {
      return res.status(403).json({ errors: [{ code: 2, message: 'Account banned' }] });
    }

    await pool.query('update public."user" set last_online = now() where id = $1', [user.id]);

    res.setHeader('Set-Cookie', `.ROBLOSECURITY=${user.id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`);

    // ТОЧНЫЕ поля, которые читает onLoginAfterMobileApiLogin (CamelCase!)
    const userInfo = {
      UserName: user.username,       // getString("UserName")
      RobuxBalance: 0,               // getInt("RobuxBalance")
      TicketsBalance: 0,             // getInt("TicketsBalance")
      IsAnyBuildersClubMember: false, // getBoolean("IsAnyBuildersClubMember")
      ThumbnailUrl: '',              // getString("ThumbnailUrl")
      UserID: Number(user.id),       // getInt("UserID")

      // на всякий случай дублируем в нижнем регистре и с другими вариантами:
      userId: Number(user.id),
      Username: user.username,
      DisplayName: user.username,
      userid: Number(user.id),
      username: user.username,
      robux: 0,
      tickets: 0,
      thumbnail: '',
      builders_club: false,
      IsPremium: false,
    };

    return res.status(200).json({
      Status: 'OK',
      ...userInfo,
      UserInfo: userInfo,
      User: userInfo,
      user: userInfo,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ errors: [{ code: 0, message: 'Server error' }] });
  }
}
