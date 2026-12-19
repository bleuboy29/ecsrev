import { Pool } from 'pg';
import jwt from 'jsonwebtoken';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
  try {
    // Достаём юзера из куки .ROBLOSECURITY (APK её шлёт)
    let userId = null;

    // Кука может быть в req.cookies['.ROBLOSECURITY'] или в заголовке Cookie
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
      UserId: Number(user.id),
      Username: user.username,
      DisplayName: user.username,
      Email: '',
      EmailVerified: true,
      IsEmailVerified: true,
      HasPasswordSet: true,
      RobuxBalance: 0,
      TicketsBalance: 0,
      IsAnyBuildersClubMember: false,
      IsPremium: false,
      ThumbnailUrl: '',
      AgeBracket: 0,
      Roles: [],
      isBanned: false,
      UserAbove13: true,
      UserUnder13: false,
      MembershipType: 0,
      AccountAgeDays: 0,
      RobloxUserId: Number(user.id),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ errors: [{ code: 0, message: 'Server error' }] });
  }
}
