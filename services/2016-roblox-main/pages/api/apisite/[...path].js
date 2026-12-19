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

  // новые заглушки
  [/^groups\/v1\/users\/\d+\/groups\/roles$/, { data: [] }],
  [/^chat\/v2\/get-user-conversations$/, []],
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

    // ===== игры =====
    const gameSession = (route.startsWith('games/') || route.startsWith('develop/v1/universes')) ? getSession(req) : null;

    // список игр пользователя
    const gamesList = route.match(/^games\/v2\/users\/(\d+)\/games$/);
    if (req.method === 'GET' && gamesList) {
      const { rows } = await pool.query(
        `select u.id, u.root_asset_id, u.is_public, u.created_at, u.updated_at, a.name, a.description
         from public.universe u
         join public.asset a on a.id = u.root_asset_id
         where u.creator_id = $1 and u.creator_type = 1
         order by u.id desc`, [gamesList[1]]);
      return res.status(200).json({
        previousPageCursor: null,
        nextPageCursor: null,
        data: rows.map(g => ({
          id: Number(g.id),
          name: g.name,
          description: g.description,
          rootPlace: { id: Number(g.root_asset_id), type: 'Place' },
          created: g.created_at,
          updated: g.updated_at,
        })),
      });
    }

    // создать игру
    if (req.method === 'POST' && route === 'develop/v1/universes/create') {
      if (!gameSession) return unauthorized();
      const me = Number(gameSession.id);
      const name = String((req.body && req.body.name) || '').trim().slice(0, 50);
      if (!name) return res.status(400).json({ errors: [{ code: 1, message: 'Name is required' }] });

      const client = await pool.connect();
      try {
        await client.query('begin');
        const asset = (await client.query(
          `insert into public.asset (name, description, asset_type, asset_genre, creator_type, creator_id, moderation_status)
           values ($1, '', 9, 1, 1, $2, 1) returning id`, [name, me])).rows[0];
        await client.query('insert into public.asset_place (asset_id) values ($1)', [asset.id]);
        const uni = (await client.query(
          `insert into public.universe (root_asset_id, is_public, creator_id, creator_type)
           values ($1, false, $2, 1) returning id`, [asset.id, me])).rows[0];
        await client.query('insert into public.universe_asset (universe_id, asset_id) values ($1, $2)', [uni.id, asset.id]);
        await client.query('commit');
        return res.status(200).json({ universeId: Number(uni.id), rootPlaceId: Number(asset.id) });
      } catch (e) {
        await client.query('rollback');
        throw e;
      } finally {
        client.release();
      }
    }

    // настройки игры: получить / сохранить
    const uniMatch = route.match(/^develop\/v1\/universes\/(\d+)$/);
    if (uniMatch && (req.method === 'GET' || req.method === 'PATCH')) {
      if (!gameSession) return unauthorized();
      const me = Number(gameSession.id);
      const uid = uniMatch[1];
      const u = (await pool.query(
        `select u.id, u.root_asset_id, u.is_public, u.creator_id, a.name, a.description,
                coalesce(p.max_player_count, 10) as max_players
         from public.universe u
         join public.asset a on a.id = u.root_asset_id
         left join public.asset_place p on p.asset_id = u.root_asset_id
         where u.id = $1`, [uid])).rows[0];
      if (!u || Number(u.creator_id) !== me) return notFound();

      if (req.method === 'PATCH') {
        const b = req.body || {};
        const name = String(b.name ?? u.name).trim().slice(0, 50) || u.name;
        const description = String(b.description ?? u.description ?? '').slice(0, 4096);
        const isPublic = typeof b.isPublic === 'boolean' ? b.isPublic : u.is_public;
        const maxPlayers = Math.min(Math.max(Number(b.maxPlayers) || u.max_players, 1), 100);
        await pool.query('update public.asset set name=$1, description=$2, updated_at=now() where id=$3', [name, description, u.root_asset_id]);
        await pool.query('update public.universe set is_public=$1, updated_at=now() where id=$2', [isPublic, uid]);
        await pool.query('update public.asset_place set max_player_count=$1 where asset_id=$2', [maxPlayers, u.root_asset_id]);
        return res.status(200).json({});
      }
      return res.status(200).json({
        id: Number(u.id), rootPlaceId: Number(u.root_asset_id),
        name: u.name, description: u.description || '',
        isPublic: u.is_public, maxPlayers: u.max_players,
      });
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
