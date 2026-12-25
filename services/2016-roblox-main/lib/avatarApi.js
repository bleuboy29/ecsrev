// services/2016-roblox-main/lib/avatarApi.js
// Avatar API for the Character page: colours, worn items, avatar/headshot images.
// Used from pages/api/apisite/[...path].js:  if (await handleAvatar(route, req, res, { pool, getSession })) return;

const TYPE_ID = { TShirt: 2, Hat: 8, Shirt: 11, Pants: 12, Face: 18, Gear: 19, Package: 32 };
const WEARABLE = ['Hat', 'TShirt', 'Shirt', 'Pants', 'Face', 'Package'];   // Gear is only used inside games, never drawn on the avatar
const MAX_PER_TYPE = { TShirt: 1, Hat: 3, Shirt: 1, Pants: 1, Face: 1, Package: 1 };
const COLOR_KEYS = ['headColorId', 'torsoColorId', 'rightArmColorId', 'leftArmColorId', 'rightLegColorId', 'leftLegColorId'];

const PALETTE_RAW = [
  [1, 'White', 'F2F3F3'], [5, 'Brick yellow', 'D7C59A'], [9, 'Light reddish violet', 'E8BAC8'], [18, 'Nougat', 'CC8E69'],
  [21, 'Bright red', 'C4281C'], [23, 'Bright blue', '0D69AC'], [24, 'Bright yellow', 'F5CD30'], [26, 'Black', '1B2A35'],
  [28, 'Dark green', '287F47'], [37, 'Bright green', '4B974B'], [38, 'Dark orange', 'A05F35'], [101, 'Medium red', 'DA867A'],
  [102, 'Medium blue', '6E99CA'], [104, 'Bright violet', '6B327C'], [105, 'Br. yellowish orange', 'E29B40'],
  [106, 'Bright orange', 'DA8541'], [107, 'Bright bluish green', '008F9C'], [119, 'Br. yellowish green', 'A4BD47'],
  [125, 'Light orange', 'EAB892'], [135, 'Sand blue', '74869D'], [141, 'Earth green', '27462D'], [151, 'Sand green', '789082'],
  [153, 'Sand red', '957977'], [192, 'Reddish brown', '694028'], [194, 'Medium stone grey', 'A3A2A5'],
  [199, 'Dark stone grey', '635F62'], [208, 'Light stone grey', 'E5E4DF'], [217, 'Brown', '7C5C46'], [226, 'Cool yellow', 'FDEA8D'],
  [1001, 'Institutional white', 'F8F8F8'], [1002, 'Mid gray', 'CDCDCD'], [1003, 'Really black', '111111'],
  [1004, 'Really red', 'FF0000'], [1010, 'Really blue', '0000FF'], [1011, 'Navy blue', '002060'],
  [1013, 'Cyan', '04AFEC'], [1016, 'Pink', 'FF66CC'], [1020, 'Lime green', '00FF00'], [1032, 'Hot pink', 'FF00BF'],
];
const PALETTE = PALETTE_RAW.map(([brickColorId, name, hex]) => ({ brickColorId, name, hexColor: '#' + hex }));
const VALID_COLORS = new Set(PALETTE.map(c => c.brickColorId));

const num = v => (Number.isSafeInteger(Number(v)) ? Number(v) : null);

export async function handleAvatar(route, req, res, { pool, getSession }) {
  const json = (code, body) => { res.status(code).json(body); return true; };
  const q = (text, args) => pool.query(text, args);
  const me = () => { const s = getSession(req); return s ? Number(s.id) : null; };

  async function getRow(uid) {
    await q('insert into public.user_avatar (user_id) values ($1) on conflict do nothing', [uid]);
    return (await q('select * from public.user_avatar where user_id = $1', [uid])).rows[0];
  }
  async function avatarJson(row) {
    const ids = (row.wearing || []).map(Number);
    const rows = ids.length ? (await q('select id, name, type from public.catalog_items where id = any($1::int8[]) and id in (select item_id from public.user_items where user_id = $2)', [ids, row.user_id])).rows : [];
    const byId = new Map(rows.map(r => [Number(r.id), r]));
    const assets = ids.filter(id => byId.has(id)).map(id => {
      const r = byId.get(id);
      return { id, name: r.name, assetType: { id: TYPE_ID[r.type] || 8, name: r.type } };   // an item that was deleted is simply skipped
    });
    return {
      scales: { height: 1, width: 1, head: 1, depth: 1, proportion: 0, bodyType: 0 },
      playerAvatarType: 'R6',
      bodyColors: row.body_colors,
      assets,
      defaultShirtApplied: true, defaultPantsApplied: true, emotes: [],
    };
  }

  // ---------- images ----------
  let m = route.match(/^thumbnails\/v1\/users\/(avatar|avatar-headshot)$/);
  if (m && req.method === 'GET') {
    const type = m[1] === 'avatar' ? 'avatar' : 'headshot';
    const ids = String(req.query.userIds || '').split(',').map(Number).filter(n => Number.isSafeInteger(n) && n > 0).slice(0, 100);
    const rows = ids.length ? (await q('select user_id, extract(epoch from updated_at)::bigint as v from public.user_avatar where user_id = any($1::int8[])', [ids])).rows : [];
    const ver = new Map(rows.map(r => [Number(r.user_id), r.v]));
    const base = 'https://' + req.headers.host;     // absolute, so the site does not prefix it
    return json(200, { data: ids.map(id => ({
      targetId: id, state: 'Completed',
      imageUrl: `${base}/api/avatar-image?id=${id}&type=${type}&v=${ver.get(id) || 0}`,
    })) });
  }

  // ---------- avatar ----------
  if (route === 'avatar/v1/avatar-rules' && req.method === 'GET') {
    return json(200, {
      playerAvatarTypes: ['R6'],
      scales: {},
      wearableAssetTypes: WEARABLE.map(n => ({ maxNumber: MAX_PER_TYPE[n], id: TYPE_ID[n], name: n })),
      bodyColorsPalette: PALETTE,
      basicBodyColorsPalette: PALETTE,
      minimumDeltaEBodyColorDifference: 0,
      proportionsAndBodyTypeEnabledForUser: false,
      defaultClothingAssetLists: { defaultShirtAssetIds: [], defaultPantsAssetIds: [] },
      bundlesEnabledForUser: false, emotesEnabledForUser: false,
    });
  }
  if (route === 'avatar/v1/avatar' && req.method === 'GET') {
    const uid = me();
    if (!uid) return json(401, { errors: [{ code: 0, message: 'Unauthorized' }] });
    return json(200, await avatarJson(await getRow(uid)));
  }
  m = route.match(/^avatar\/v1\/users\/(\d+)\/avatar$/);
  if (m && req.method === 'GET') {
    return json(200, await avatarJson(await getRow(Number(m[1]))));
  }
  m = route.match(/^avatar\/v1\/users\/(\d+)\/outfits$/);
  if (m && req.method === 'GET') {
    return json(200, { filteredCount: 0, total: 0, data: [] });
  }

  if (req.method === 'POST' && route.startsWith('avatar/v1/avatar/')) {
    const uid = me();
    if (!uid) return json(401, { errors: [{ code: 0, message: 'Unauthorized' }] });
    const b = req.body || {};

    if (route === 'avatar/v1/avatar/set-body-colors') {
      const colors = {};
      for (const k of COLOR_KEYS) {
        const v = num(b[k]);
        if (v === null || !VALID_COLORS.has(v)) return json(400, { errors: [{ code: 3, message: 'Invalid color: ' + k }] });
        colors[k] = v;
      }
      await getRow(uid);
      await q('update public.user_avatar set body_colors = $1, render_stale = true, updated_at = now() where user_id = $2', [JSON.stringify(colors), uid]);
      return json(200, { success: true });
    }

    if (route === 'avatar/v1/avatar/set-wearing-assets') {
      const asked = [...new Set((Array.isArray(b.assetIds) ? b.assetIds : []).map(num).filter(n => n !== null && n > 0))].slice(0, 30);
      const rows = asked.length
        ? (await q('select id, type from public.catalog_items where id = any($1::int8[]) and coalesce(hidden, false) = false and id in (select item_id from public.user_items where user_id = $2)', [asked, uid])).rows : [];
      const ok = [], invalid = [], count = {};
      const typeOf = new Map(rows.map(r => [Number(r.id), r.type]));
      for (const id of asked) {
        const t = typeOf.get(id);
        if (!t || !WEARABLE.includes(t) || (count[t] || 0) >= MAX_PER_TYPE[t]) { invalid.push(id); continue; }
        count[t] = (count[t] || 0) + 1; ok.push(id);
      }
      await getRow(uid);
      await q('update public.user_avatar set wearing = $1::int8[], render_stale = true, updated_at = now() where user_id = $2', [ok, uid]);
      return json(200, { success: true, invalidAssetIds: invalid });
    }

    if (route === 'avatar/v1/avatar/redraw-thumbnail') {
      await getRow(uid);
      await q('update public.user_avatar set render_stale = true, updated_at = now() where user_id = $1', [uid]);
      return json(200, { success: true });
    }
  }
  return false;
}
