import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
  try {
    let userId = null;

    if (req.cookies && req.cookies['.ROBLOSECURITY']) {
      userId = req.cookies['.ROBLOSECURITY'];
    } else if (req.headers.cookie) {
      const m = req.headers.cookie.match(/\.ROBLOSECURITY=([^;]+)/);
      if (m) userId = m[1];
    }

    if (!userId) {
      return res.status(401).json({ errors: [{ code: 0, message: 'Unauthorized' }] });
    }

    const { rows } = await pool.query(
      'select id, username from public."user" where id = $1',
      [Number(userId)]
    );
    const user = rows[0];

    if (!user) {
      return res.status(401).json({ errors: [{ code: 0, message: 'User not found' }] });
    }

    return res.status(200).json({
      UserID: Number(user.id),
      Username: user.username,
      DisplayName: user.username,
      RobuxBalance: 0,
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
