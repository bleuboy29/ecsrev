import { Pool } from 'pg';
import jwt from 'jsonwebtoken';
import { getTier, buyMembership } from '../../../lib/membership';
import { handleAvatar } from '../../../lib/avatarApi';
import { handleShop } from '../../../lib/shopApi';
import { handleTransactions } from '../../../lib/transactionsApi';
import { DEFAULT_RBXL_NAME, DEFAULT_RBXL_B64, RENDER_URI, VERIFY_URI, VERIFY_SECONDS } from '../../../lib/defaultPlace';

export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };

const COOLDOWN_SECONDS = 180;         // кулдаун между созданием игр (3 минуты)
const MAX_GAMES = 10;                 // максимум игр (слотов) на игрока
const COOLDOWN_EXEMPT_IDS = [1, 5];       // id без кулдауна, например [1]
const MAX_RBXL_BYTES = 3 * 1024 * 1024;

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

async function ownedPlace(placeId, me) {
  const { rows } = await pool.query(
    `select a.id, a.name, a.description, a.creator_id, u.id as universe_id, u.is_public,
            coalesce(p.max_player_count, 10) as max_players, e.rbxl_name
     from public.asset a
     join public.universe u on u.root_asset_id = a.id
     left join public.asset_place p on p.asset_id = a.id
     left join public.place_extra e on e.asset_id = a.id
     where a.id = $1 and a.asset_type = 9`, [placeId]);
  const r = rows[0];
  return r && Number(r.creator_id) === me ? r : null;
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
    const badges = route.match(/^accountinformation\/v1\/users\/(\d+)\/roblox-badges$/);
    if (badges) return res.status(200).json([1].includes(Number(badges[1])) ? [{ id: 1, name: 'Administrator' }] : []);
    if (await handleAvatar(route, req, res, { pool, getSession })) return;
    if (await handleShop(route, req, res, { pool, getSession })) return;
    if (await handleTransactions(route, req, res, { pool, getSession })) return;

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
    const gameSession = getSession(req);
    const meId = gameSession ? Number(gameSession.id) : null;

    // список игр пользователя (владельцу в Develop - все, остальным и в профиле - только публичные)
    const gamesList = route.match(/^games\/v2\/users\/(\d+)\/games$/);
    if (req.method === 'GET' && gamesList) {
      const ownerView = meId === Number(gamesList[1]) && String(req.headers.referer || '').includes('/develop');
      const { rows } = await pool.query(
        `select u.id, u.root_asset_id, u.is_public, u.created_at, u.updated_at, a.name, a.description
         from public.universe u
         join public.asset a on a.id = u.root_asset_id
         where u.creator_id = $1 and u.creator_type = 1 and ($2 or u.is_public = true)
         order by u.id desc`, [gamesList[1], ownerView]);
      return res.status(200).json({
        previousPageCursor: null,
        nextPageCursor: null,
        data: rows.map(g => ({
          id: Number(g.id),
          name: g.name,
          description: g.description,
          rootPlace: { id: Number(g.root_asset_id), type: 'Place' },
          isPublic: !!g.is_public,
          created: g.created_at,
          updated: g.updated_at,
        })),
      });
    }

    // страница Games: сортировки
    if (req.method === 'GET' && route === 'games/v1/games/sorts') {
      return res.status(200).json({
        sorts: [{ token: 'newest', name: 'newest', displayName: 'New Games', gameSortContent: 'Games' }],
        timeOptionsMetadata: [],
        gameFilterOptionsMetadata: [],
      });
    }

    // страница Games: список публичных игр
    if (req.method === 'GET' && route === 'games/v1/games/list') {
      const limit = Math.min(Math.max(Number(req.query.maxRows) || 50, 1), 100);
      const keyword = String(req.query.keyword || '').trim();
      const { rows } = await pool.query(
        `select u.id as uid, a.id as pid, a.name, a.creator_id, us.username,
                coalesce(br.playing, 0) as playing
         from public.universe u
         join public.asset a on a.id = u.root_asset_id
         join public."user" us on us.id = u.creator_id
         left join (select place_id, sum(players) as playing
                    from public.browser_room
                    where last_seen > now() - interval '45 seconds'
                    group by place_id) br on br.place_id = a.id
         where u.is_public = true and ($1 = '' or a.name ilike '%' || $1 || '%')
         order by u.id desc limit $2`, [keyword, limit]);
      return res.status(200).json({
        games: rows.map(g => ({
          universeId: Number(g.uid), placeId: Number(g.pid), name: g.name,
          playerCount: Number(g.playing) || 0, totalUpVotes: 0, totalDownVotes: 0,
          creatorId: Number(g.creator_id), creatorType: 'User', creatorName: g.username,
        })),
        suggestedKeyword: null, correctedKeyword: null, filteredKeyword: null,
        hasMoreRows: false, nextPageExists: false, feedbackContext: null,
      });
    }

    // детали плейса (для Configure Place)
    if (req.method === 'GET' && route === 'games/v1/games/multiget-place-details') {
      const ids = String(req.query.placeIds || '').split(',').map(Number).filter(Number.isFinite);
      const { rows } = await pool.query(
        `select a.id, a.name, a.description, a.creator_id, u.id as universe_id, u.is_public,
                coalesce(p.max_player_count, 10) as max_players, e.rbxl_name
         from public.asset a
         join public.universe u on u.root_asset_id = a.id
         left join public.asset_place p on p.asset_id = a.id
         left join public.place_extra e on e.asset_id = a.id
         where a.id = any($1::bigint[]) and a.asset_type = 9`, [ids]);
      return res.status(200).json(rows
        .filter(r => r.is_public || Number(r.creator_id) === meId)
        .map(r => ({
          placeId: Number(r.id), universeId: Number(r.universe_id),
          name: r.name, description: r.description || '', genre: 'All',
          maxPlayerCount: r.max_players, isPublic: r.is_public, rbxlName: r.rbxl_name || null,
          builder: '', builderId: Number(r.creator_id),
        })));
    }

    // иконки игр и картинки ассетов
    if (req.method === 'GET' && route === 'thumbnails/v1/games/icons') {
      const ids = String(req.query.universeIds || '').split(',').map(Number).filter(Number.isFinite);
      const { rows } = await pool.query(
        `select u.id, e.icon, extract(epoch from (now() - u.created_at)) as age
         from public.universe u
         left join public.place_extra e on e.asset_id = u.root_asset_id
         where u.id = any($1::bigint[])`, [ids]);
      const map = Object.fromEntries(rows.map(r => [Number(r.id),
        (r.icon === RENDER_URI && Number(r.age) < VERIFY_SECONDS) ? VERIFY_URI : r.icon]));
      return res.status(200).json({
        data: ids.map(id => ({ targetId: id, state: 'Completed', imageUrl: map[id] || placeholder })),
      });
    }
    if (req.method === 'GET' && route === 'thumbnails/v1/assets') {
      const ids = String(req.query.assetIds || '').split(',').map(Number).filter(Number.isFinite);
      const base = 'https://' + req.headers.host;     // absolute url, so the site does not prefix it
      // 1) game icons (as before)
      const { rows } = await pool.query(
        `select e.asset_id, e.icon, extract(epoch from (now() - a.created_at)) as age
         from public.place_extra e join public.asset a on a.id = e.asset_id
         where e.asset_id = any($1::bigint[])`, [ids]);
      const map = Object.fromEntries(rows.map(r => [Number(r.asset_id),
        (r.icon === RENDER_URI && Number(r.age) < VERIFY_SECONDS) ? VERIFY_URI : r.icon]));
      // 2) catalog items: our own render (item_thumbs), else the clothing template, else grey square
      const items = (await pool.query(
        `select i.id, i.type, (t.item_id is not null) as has_thumb,
                coalesce(extract(epoch from t.updated_at)::bigint, 0) as v, (f.item_id is not null) as has_file
         from public.catalog_items i
         left join public.item_thumbs t on t.item_id = i.id
         left join public.item_files f on f.item_id = i.id
         where i.id = any($1::bigint[])`, [ids])).rows;
      const itemMap = {};
      for (const r of items) {
        if (r.has_thumb) itemMap[Number(r.id)] = `${base}/api/item-thumb?id=${r.id}&v=${r.v}`;
        else if ((r.type === 'Shirt' || r.type === 'Pants') && r.has_file) itemMap[Number(r.id)] = `${base}/api/item-image?id=${r.id}`;
      }
      return res.status(200).json({
        data: ids.map(id => ({ targetId: id, state: 'Completed', imageUrl: itemMap[id] || map[id] || placeholder })),
      });
    }

    // поиск пользователей
    if (req.method === 'GET' && route === 'search/users/results') {
      const keyword = String(req.query.keyword || '').trim().slice(0, 50);
      const limit = Math.min(Math.max(Number(req.query.maxRows) || 12, 1), 50);
      const offset = Math.max(Number(req.query.startIndex) || 0, 0);
      const like = '%' + keyword.replace(/[\\%_]/g, '\\$&') + '%';
      const total = (await pool.query(
        'select count(*)::int as c from public."user" where username ilike $1', [like])).rows[0].c;
      const { rows } = await pool.query(
        'select id, username from public."user" where username ilike $1 order by username limit $2 offset $3',
        [like, limit, offset]);
      return res.status(200).json({
        Keyword: keyword, StartIndex: offset, MaxRows: limit, TotalResults: total,
        UserSearchResults: rows.map(r => ({
          UserId: Number(r.id), Name: r.username, DisplayName: r.username,
          Blurb: '', PreviousUserNamesRaw: '', PreviousUserNames: '',
          IsOnline: false, LastLocation: '', LastSeenDate: null,
          UserProfilePageUrl: `/users/${Number(r.id)}/profile`,
          PrimaryGroup: '', PrimaryGroupUrl: '',
        })),
      });
    }

    // страница игры: каталог говорит "это не обычный ассет" (код 11), фронтенд берёт данные из place details
    if (req.method === 'POST' && route === 'catalog/v1/catalog/items/details') {
      return res.status(406).json({ errors: [{ code: 11, message: 'Bad asset type' }] });
    }

    // страница игры: детали universe
    if (req.method === 'GET' && route === 'games/v1/games') {
      const ids = String(req.query.universeIds || '').split(',').map(Number).filter(Number.isFinite);
      const { rows } = await pool.query(
        `select u.id, u.root_asset_id, u.is_public, u.creator_id, u.created_at, u.updated_at,
                a.name, a.description, us.username, coalesce(p.max_player_count, 10) as max_players,
                (select coalesce(sum(br.players), 0) from public.browser_room br
                  where br.place_id = u.root_asset_id and br.last_seen > now() - interval '45 seconds') as playing
         from public.universe u
         join public.asset a on a.id = u.root_asset_id
         join public."user" us on us.id = u.creator_id
         left join public.asset_place p on p.asset_id = u.root_asset_id
         where u.id = any($1::bigint[])`, [ids]);
      return res.status(200).json({
        data: rows.filter(r => r.is_public || Number(r.creator_id) === meId).map(r => ({
          id: Number(r.id), rootPlaceId: Number(r.root_asset_id),
          name: r.name, description: r.description || '',
          sourceName: r.name, sourceDescription: r.description || '',
          creator: { id: Number(r.creator_id), type: 'User', name: r.username, isRNVAccount: false },
          price: null, allowedGearGenres: [], allowedGearCategories: [], isGenreEnforced: false,
          copyingAllowed: false, playing: Number(r.playing) || 0, visits: 0, maxPlayers: r.max_players,
          created: r.created_at, updated: r.updated_at,
          studioAccessToApisAllowed: false, createVipServersAllowed: false,
          universeAvatarType: 'MorphToR15', genre: 'All', isAllGenre: true,
          isFavoritedByUser: false, favoritedCount: 0,
        })),
      });
    }

    // страница игры: картинки (пока пусто) и голоса
    if (req.method === 'GET' && /^games\/v2\/games\/\d+\/media$/.test(route)) {
      return res.status(200).json({ data: [] });
    }
    if (req.method === 'GET' && route === 'games/v1/games/votes') {
      const ids = String(req.query.universeIds || '').split(',').map(Number).filter(Number.isFinite);
      return res.status(200).json({ data: ids.map(id => ({ id, upVotes: 0, downVotes: 0 })) });
    }

    // создать игру (кулдаун 23 часа)
    if (req.method === 'POST' && route === 'develop/v1/universes/create') {
      if (!gameSession) return unauthorized();
      const me = meId;
      const owner = await findUser(me);
      if (!owner) return unauthorized();

      if (!COOLDOWN_EXEMPT_IDS.includes(me)) {
        const age = (await pool.query(
          `select extract(epoch from (now() - max(created_at)))::int as age
           from public.universe where creator_id = $1 and creator_type = 1`, [me])).rows[0].age;
        if (age !== null && age < COOLDOWN_SECONDS) {
          const left = COOLDOWN_SECONDS - age;
          return res.status(429).json({ errors: [{ code: 429,
            message: `You can create a new game in ${Math.floor(left / 60)}m ${left % 60}s` }] });
        }
      }

      const used = Number((await pool.query(
        'select count(*) as n from public.universe where creator_id = $1 and creator_type = 1', [me])).rows[0].n);
      if (used >= MAX_GAMES) {
        return res.status(400).json({ errors: [{ code: 400,
          message: `You have used all ${MAX_GAMES} game slots. Delete a game to create a new one.` }] });
      }

      const client = await pool.connect();
      try {
        await client.query('begin');
        // название по умолчанию: "<ник>: Starter Place: <номер игры у этого игрока>"
        const nth = used + 1;
        const name = `${owner.name}: Starter Place: ${nth}`.slice(0, 50);
        const asset = (await client.query(
          `insert into public.asset (name, description, asset_type, asset_genre, creator_type, creator_id, moderation_status)
           values ($1, '', 9, 1, 1, $2, 1) returning id`, [name, me])).rows[0];
        await client.query('insert into public.asset_place (asset_id) values ($1)', [asset.id]);
        const uni = (await client.query(
          `insert into public.universe (root_asset_id, is_public, creator_id, creator_type)
           values ($1, false, $2, 1) returning id`, [asset.id, me])).rows[0];
        await client.query('insert into public.universe_asset (universe_id, asset_id) values ($1, $2)', [uni.id, asset.id]);
        // стартовый плейс Baseplate.rbxl + иконка (Rendered). Первые 5 сек показывается Verification
        await client.query(
          `insert into public.place_extra (asset_id, icon, rbxl_name, rbxl_data, rbxl_updated_at)
           values ($1, $2, $3, $4, now())`,
          [asset.id, RENDER_URI, DEFAULT_RBXL_NAME, Buffer.from(DEFAULT_RBXL_B64, 'base64')]);
        await client.query('commit');
        return res.status(200).json({ universeId: Number(uni.id), rootPlaceId: Number(asset.id) });
      } catch (e) {
        await client.query('rollback');
        throw e;
      } finally {
        client.release();
      }
    }

    // настройки игры: получить / сохранить (имя, описание, public, игроки)
    const uniMatch = route.match(/^develop\/v1\/universes\/(\d+)$/);
    if (uniMatch && (req.method === 'GET' || req.method === 'PATCH')) {
      if (!gameSession) return unauthorized();
      const me = meId;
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

    // максимум игроков (вкладка Access)
    const maxMatch = route.match(/^develop\/v1\/universes\/(\d+)\/max-player-count$/);
    if (req.method === 'PATCH' && maxMatch) {
      if (!gameSession) return unauthorized();
      const u = (await pool.query('select root_asset_id, creator_id from public.universe where id = $1', [maxMatch[1]])).rows[0];
      if (!u || Number(u.creator_id) !== meId) return notFound();
      const maxPlayers = Math.min(Math.max(Number(req.body && req.body.maxPlayers) || 10, 1), 100);
      await pool.query('update public.asset_place set max_player_count=$1 where asset_id=$2', [maxPlayers, u.root_asset_id]);
      return res.status(200).json({});
    }

    // имя и описание (вкладка Basic Settings)
    const assetMatch = route.match(/^develop\/v1\/assets\/(\d+)$/);
    if (req.method === 'PATCH' && assetMatch) {
      if (!gameSession) return unauthorized();
      const p = await ownedPlace(assetMatch[1], meId);
      if (!p) return notFound();
      const b = req.body || {};
      const name = String(b.name ?? p.name).trim().slice(0, 50) || p.name;
      const description = String(b.description ?? p.description ?? '').slice(0, 4096);
      await pool.query('update public.asset set name=$1, description=$2, updated_at=now() where id=$3', [name, description, p.id]);
      return res.status(200).json({});
    }

    // скачать .rbxl игры (для браузерного клиента): публичные - всем, приватные - владельцу
    const rbxlMatch = route.match(/^develop\/v1\/places\/(\d+)\/rbxl$/);
    if (req.method === 'GET' && rbxlMatch) {
      const { rows } = await pool.query(
        `select e.rbxl_name, e.rbxl_data, u.is_public, u.creator_id
         from public.universe u
         join public.place_extra e on e.asset_id = u.root_asset_id
         where u.root_asset_id = $1 and e.rbxl_data is not null`, [rbxlMatch[1]]);
      const f = rows[0];
      if (!f || !(f.is_public || Number(f.creator_id) === meId)) return notFound();
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('X-File-Name', encodeURIComponent(f.rbxl_name || 'place.rbxl'));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(f.rbxl_data);
    }

    // загрузка иконки игры
    const iconMatch = route.match(/^develop\/v1\/places\/(\d+)\/icon$/);
    if (req.method === 'POST' && iconMatch) {
      if (!gameSession) return unauthorized();
      const p = await ownedPlace(iconMatch[1], meId);
      if (!p) return notFound();
      const image = String((req.body && req.body.image) || '');
      if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image) || image.length > 600000)
        return res.status(400).json({ errors: [{ code: 2, message: 'Invalid or too large image' }] });
      await pool.query(
        `insert into public.place_extra (asset_id, icon) values ($1, $2)
         on conflict (asset_id) do update set icon = excluded.icon`, [p.id, image]);
      return res.status(200).json({});
    }

    // загрузка .rbxl файла
    const fileMatch = route.match(/^develop\/v1\/places\/(\d+)\/upload$/);
    if (req.method === 'POST' && fileMatch) {
      if (!gameSession) return unauthorized();
      const p = await ownedPlace(fileMatch[1], meId);
      if (!p) return notFound();
      const fileName = String((req.body && req.body.fileName) || '').slice(0, 200);
      if (!/\.(rbxl|rbxlx)$/i.test(fileName))
        return res.status(400).json({ errors: [{ code: 3, message: 'Only .rbxl or .rbxlx files are allowed' }] });
      const buf = Buffer.from(String((req.body && req.body.data) || ''), 'base64');
      if (buf.length === 0 || buf.length > MAX_RBXL_BYTES)
        return res.status(400).json({ errors: [{ code: 4, message: 'File is empty or larger than 3 MB' }] });
      await pool.query(
        `insert into public.place_extra (asset_id, rbxl_name, rbxl_data, rbxl_updated_at) values ($1, $2, $3, now())
         on conflict (asset_id) do update set rbxl_name = excluded.rbxl_name, rbxl_data = excluded.rbxl_data, rbxl_updated_at = now()`,
        [p.id, fileName, buf]);
      return res.status(200).json({});
    }

    // засчитать заход через браузерный клиент (RCC его не видит): 1 раз на игрока за 30 минут
    const visitMatch = route.match(/^games\/v1\/games\/(\d+)\/browser-visit$/);
    if (req.method === 'POST' && visitMatch) {
      const session = getSession(req);
      const user = session && await findUser(session.id);
      if (!user) return unauthorized();
      const placeId = visitMatch[1];
      const { rows: exists } = await pool.query(
        'select 1 from public.asset_place where asset_id = $1', [placeId]);
      if (!exists[0]) return notFound();
      const { rows: recent } = await pool.query(
        `select 1 from public.asset_play_history
         where user_id = $1 and asset_id = $2 and created_at > now() - interval '30 minutes' limit 1`,
        [user.id, placeId]);
      if (!recent[0]) {
        await pool.query(
          'insert into public.asset_play_history (asset_id, user_id, ended_at) values ($1, $2, now())',
          [placeId, user.id]);
        await pool.query(
          'update public.asset_place set visit_count = visit_count + 1 where asset_id = $1', [placeId]);
      }
      return res.status(200).json({});
    }

    // членство (Builders Club): 0 нет, 1 Classic, 2 Turbo, 3 Outrageous
    const memMatch = route.match(/^premiumfeatures\/v1\/users\/(\d+)\/validate-membership$/);
    if (req.method === 'GET' && memMatch) {
      const tier = await getTier(pool, Number(memMatch[1]));
      return res.status(200).json(tier || false);
    }
    if (req.method === 'POST' && route === 'premiumfeatures/v1/membership/purchase') {
      if (!gameSession) return unauthorized();
      const r = await buyMembership(pool, meId, Number(req.body && req.body.type));
      if (r.status !== 200) return res.status(r.status).json({ errors: [{ code: r.status, message: r.message }] });
      return res.status(200).json({ ok: true, bonus: r.bonus });
    }

    // выбор членства на странице /internal/membership: 0 нет, 1 BC, 3 OBC, 4 Premium
    if (req.method === 'POST' && route === 'premiumfeatures/v1/membership/set') {
      if (!gameSession) return unauthorized();
      const type = Number(req.body && req.body.type);
      if (![0, 1, 3, 4].includes(type))
        return res.status(400).json({ errors: [{ code: 400, message: 'Invalid membership' }] });
      if (type === 0) {
        await pool.query('delete from public.user_membership where user_id = $1', [meId]);
      } else {
        await pool.query(
          `insert into public.user_membership (user_id, membership_type, expires_at) values ($1, $2, null)
           on conflict (user_id) do update set membership_type = excluded.membership_type, expires_at = null, updated_at = now()`,
          [meId, type]);
      }
      return res.status(200).json({ ok: true });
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
