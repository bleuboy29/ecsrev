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

const placeholder =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420"><rect width="100%" height="100%" fill="#bbb"/></svg>');

// заглушки: пустые, но правильные по формату ответы
const stubs = [
  [/^chat\/v2\/chat-settings$/, { chatEnabled: true, isActiveChatUser: true }],
  [/^trades\/v1\/trades\/inbound\/count$/, { count: 0 }],
  [/^friends\/v1\/user\/friend-requests\/count$/, { count: 0 }],
  [/^economy\/v1\/users\/\d+\/currency$/, { robux: 0 }],
  [/^friends\/v1\/users\/\d+\/friends$/, { data: [] }],
  [/^presence\/v1\/presence\/users$/, { userPresences: [] }],
  [/^premiumfeatures\/v1\/users\/\d+\/validate-membership$/, false],
  [/^accountinformation\/v1\/users\/\d+\/roblox-badges$/, []],
  [/^privatemessages\/v1\/announcements$/, { collection: [], totalCollectionSize: 0 }],
  [/^avatar\/v1\/users\/\d+\/avatar$/, {
    scales: { height: 1, width: 1, head: 1, depth: 1, proportion: 0, bodyType: 0 },
    playerAvatarType: 'R15',
    bodyColors: { headColorId: 1001, torsoColorId: 1001, rightArmColorId: 1001, leftArmColorId: 1001, rightLegColorId: 1001, leftLegColorId: 1001 },
    assets: [], defaultShirtApplied: true, defaultPantsApplied: true, emotes: []
  }],
];

export default async function handler(req, res) {
  const route = [].concat(req.query.path || []).join('/');
  const notFound = () => res.status(404).json({ errors: [{ code: 0, message: 'Not found' }] });
  const unauthorized = () => res.status(401).json({ errors: [{ code: 0, message: 'Unauthorized' }] });

  try {
    // оранжевая полоса сверху
    if (req.method === 'GET' && route === 'api/alerts/alert-info') {
      return res.status(200).json({
        IsVisible: true,
        Text: 'Rendering BUGS!!! Also the render generates default player',
        LinkUrl: '',
      });
    }

    // кто сейчас вошёл
    if (req.method === 'GET' && route === 'users/v1/users/authenticated') {
      const session = getSession(req);
      const user = session && await findUser(session.id);
      if (!user) return unauthorized();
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

    // ===== личные сообщения =====
    if (route.startsWith('privatemessages/v1/messages')) {
      const session = getSession(req);
      if (!session) return unauthorized();
      const me = Number(session.id);

      // число непрочитанных
      if (req.method === 'GET' && route === 'privatemessages/v1/messages/unread/count') {
        const { rows } = await pool.query(
          'select count(*)::int as c from public.private_message where recipient_id = $1 and is_read = false and is_archived = false', [me]);
        return res.status(200).json({ count: rows[0].c });
      }

      // список: inbox / sent / archive
      if (req.method === 'GET' && route === 'privatemessages/v1/messages') {
        const tab = String(req.query.messageTab || 'inbox');
        const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 10, 1), 50);
        const pageNumber = Math.max(Number(req.query.pageNumber) || 0, 0);

        let where = 'm.recipient_id = $1 and m.is_archived = false';
        if (tab === 'sent') where = 'm.sender_id = $1';
        if (tab === 'archive') where = 'm.recipient_id = $1 and m.is_archived = true';

        const total = (await pool.query(
          `select count(*)::int as c from public.private_message m where ${where}`, [me])).rows[0].c;

        const { rows } = await pool.query(
          `select m.id, m.subject, m.body, m.is_read, m.created_at,
                  s.id as sid, s.username as sname, r.id as rid, r.username as rname
           from public.private_message m
           join public."user" s on s.id = m.sender_id
           join public."user" r on r.id = m.recipient_id
           where ${where}
           order by m.created_at desc
           limit $2 offset $3`, [me, pageSize, pageNumber * pageSize]);

        return res.status(200).json({
          collection: rows.map(m => ({
            id: Number(m.id),
            sender: { id: Number(m.sid), name: m.sname, displayName: m.sname },
            recipient: { id: Number(m.rid), name: m.rname, displayName: m.rname },
            subject: m.subject,
            body: m.body,
            created: m.created_at,
            updated: m.created_at,
            isRead: m.is_read,
            isSystemMessage: false,
            isReportAbuseDisplayed: false,
          })),
          totalCollectionSize: total,
          totalPages: Math.max(Math.ceil(total / pageSize), 1),
          pageNumber,
        });
      }

      // прочитано / не прочитано / в архив / из архива
      const actions = {
        'privatemessages/v1/messages/mark-read': ['is_read', true],
        'privatemessages/v1/messages/mark-unread': ['is_read', false],
        'privatemessages/v1/messages/archive': ['is_archived', true],
        'privatemessages/v1/messages/unarchive': ['is_archived', false],
      };
      if (req.method === 'POST' && actions[route]) {
        const [column, value] = actions[route];
        const ids = (req.body && req.body.messageIds || []).map(Number).filter(Number.isFinite);
        await pool.query(
          `update public.private_message set ${column} = $1 where id = any($2::bigint[]) and recipient_id = $3`,
          [value, ids, me]);
        return res.status(200).json({});
      }
    }

    // заглушки
    if (req.method === 'GET') {
      for (const [re, body] of stubs) {
        if (re.test(route)) return res.status(200).json(body);
      }

      // аватарки (серый квадрат)
      if (/^thumbnails\/v1\/users\/(avatar|avatar-headshot)$/.test(route)) {
        const ids = String(req.query.userIds || '').split(',').filter(Boolean);
        return res.status(200).json({
          data: ids.map(id => ({ targetId: Number(id), state: 'Completed', imageUrl: placeholder }))
        });
      }
    }

    console.log('API not implemented:', req.method, route);
    return notFound();
  } catch (e) {
    console.error(e);
    return res.status(500).json({ errors: [{ code: 0, message: 'Server error' }] });
  }
}
