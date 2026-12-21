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

    // UserInfo — объект, который читает onLoginAfterApiLogin
    const userInfo = {
      // CamelCase (как ждёт onLoginAfterApiLogin: UserID / userId)
      UserID: Number(user.id),
      userId: Number(user.id),
      Username: user.username,
      DisplayName: user.username,
      RobuxBalance: 0,
      TicketsBalance: 0,
      ThumbnailUrl: '',
      IsAnyBuildersClubMember: false,
      IsPremium: false,
      // нижний регистр (как ждёт SharedPreferences)
      userid: Number(user.id),
      username: user.username,
      robux: 0,
      tickets: 0,
      thumbnail: '',
      builders_club: false,
    };

    return res.status(200).json({
      Status: 'OK',
      // всё в корне (на случай, если UserInfo нет — APK берёт весь ответ)
      ...userInfo,
      // и вложенный UserInfo (как ждёт onLoginAfterApiLogin)
      UserInfo: userInfo,
      User: userInfo,
      user: userInfo,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ errors: [{ code: 0, message: 'Server error' }] });
  }
}
