import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
  try {
    let userId = null;

    // Берём куку из заголовка (req.cookies не парсит .ROBLOSECURITY)
    if (req.headers.cookie) {
      const m = req.headers.cookie.match(/\.ROBLOSECURITY=([^;]+)/);
      if (m) userId = m[1];
    }

    if (!userId) {
      return res.status(401).json({ errors: [{ code: 0, message: 'Unauthorized' }] });
    }

    // 1. Берём юзера
    const { rows } = await pool.query(
      'select id, username from public."user" where id = $1',
      [Number(userId)]
    );
    const user = rows[0];

    if (!user) {
      return res.status(401).json({ errors: [{ code: 0, message: 'User not found' }] });
    }

    // 2. Пытаемся взять robux из economy (если таблица/поле есть)
    let robux = 0;
    try {
      const econ = await pool.query(
        'select robux from public."economy" where user_id = $1',
        [Number(user.id)]
      );
      if (econ.rows[0] && typeof econ.rows[0].robux !== 'undefined') {
        robux = Number(econ.rows[0].robux) || 0;
      }
    } catch (e) {
      // Если таблицы/поля нет — robux = 0
      robux = 0;
    }

    return res.status(200).json({
      UserID: Number(user.id),
      Username: user.username,
      DisplayName: user.username,
      RobuxBalance: robux,
      TicketsBalance: 0,
      IsAnyBuildersClubMember: false,
      IsPremium: false,
      ThumbnailUrl: '',
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ errors: [{ code: 0, message: 'Server error' }] });
  }
}
