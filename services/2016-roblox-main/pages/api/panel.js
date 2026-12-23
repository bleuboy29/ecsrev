// services/2016-roblox-main/pages/api/panel.js  (заменить)
import { Pool } from 'pg';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { inspectRbxm } from '../../lib/rbxm';
import { extractParts } from '../../lib/rbxmParts';
import { findHatAssets, downloadAsset } from '../../lib/rbxmAssets';
import { meshToObj } from '../../lib/robloxMesh';

export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});
const SORTS = { id: 'id', username: 'username', created_at: 'created_at', robux: 'robux', tickets: 'tickets' };


const isImage = b => b && b.length > 8 && ((b[0] === 0x89 && b[1] === 0x50) || (b[0] === 0xff && b[1] === 0xd8));

// Reads the hat file, downloads its mesh + texture from Roblox ONCE and keeps them in our database (item_models).
async function saveHatModel(itemId, file) {
  const a = findHatAssets(file);
  if (!a.meshId) return { ok: false, reason: 'no MeshId inside this file' };
  const [meshBuf, texBuf] = await Promise.all([
    downloadAsset(a.meshId),
    a.textureId ? downloadAsset(a.textureId).catch(() => null) : Promise.resolve(null),
  ]);
  const obj = meshToObj(meshBuf);
  const tex = isImage(texBuf) ? texBuf : null;
  await pool.query(
    `insert into public.item_models (item_id, obj, texture, mesh_id, texture_id) values ($1, $2, $3, $4, $5)
     on conflict (item_id) do update set obj = excluded.obj, texture = excluded.texture, mesh_id = excluded.mesh_id, texture_id = excluded.texture_id, updated_at = now()`,
    [itemId, obj, tex, a.meshId, a.textureId]);
  return { ok: true, hasTexture: !!tex };
}

export default async function handler(req, res) {
  let session;
  try {
    session = jwt.verify(req.cookies.session, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Please log in' });
  }
  const q = (text, args) => pool.query(text, args);
  const int = v => (Number.isSafeInteger(Number(v)) ? Number(v) : null);
  try {
    const me = (await q('select id, username, banned from public."user" where id = $1', [session.id])).rows[0];
    if (!me || me.banned || Number(me.id) !== 1 || me.username !== 'Syntax') {
      return res.status(403).json({ error: 'Owner only' });
    }
    const log = (action, detail) => q('insert into public.audit_log (actor, action, detail) values ($1, $2, $3)', [me.username, action, detail]);

    if (req.method === 'GET') {
      const { tab, search = '', sort, column, limit } = req.query;
      if (tab === 'users') {
        const col = SORTS[column] || 'id';
        const dir = sort === 'DESC' ? 'desc' : 'asc';
        const { rows } = await q(
          `select id, username, created_at, last_online, robux, tickets, (banned and (ban_until is null or ban_until > now())) as banned from public."user"
           where $1 = '' or username ilike '%' || $1 || '%' or id::text = $1
           order by ${col} ${dir} limit $2`, [String(search), Math.min(Number(limit) || 25, 100)]);
        return res.json({ me: me.username, users: rows });
      }
      if (tab === 'reports') {
        const { rows } = await q(
          `select r.*, a.username as accused_name, p.username as reporter_name,
                  (select count(*) from public.reports x where x.accused_id = r.accused_id and x.status = 'Open') as accused_open
           from public.reports r
           left join public."user" a on a.id = r.accused_id
           left join public."user" p on p.id = r.reporter_id
           order by r.id desc limit 100`);
        return res.json({ me: me.username, reports: rows });
      }
      if (tab === 'codes') return res.json({ me: me.username, codes: (await q('select * from public.promo_codes order by created_at desc')).rows });
      if (tab === 'catalog') return res.json({ me: me.username, items: (await q('select i.*, f.size, f.filename, f.summary, exists(select 1 from public.item_models m where m.item_id = i.id) as has_model from public.catalog_items i left join public.item_files f on f.item_id = i.id where coalesce(i.hidden, false) = false order by i.id desc limit 200')).rows });
      if (tab === 'security') return res.json({ me: me.username, log: (await q('select * from public.audit_log order by id desc limit 100')).rows });
      if (tab === 'system') {
        const s = (await q(`select (select count(*) from public."user") users, (select count(*) from public."user" where banned) banned,
          (select count(*) from public.reports where status = 'Open') reports, (select coalesce(sum(robux), 0) from public."user") robux`)).rows[0];
        return res.json({ me: me.username, stats: s });
      }
      if (tab === 'user') {
        const id = int(req.query.id);
        const u = (await q(`select id, username, description, created_at, last_online, robux, tickets, ban_until,
          (banned and (ban_until is null or ban_until > now())) as banned, reg_ip_hash, last_ip_hash from public."user" where id = $1`, [id])).rows[0];
        if (!u) return res.status(404).json({ error: 'User not found' });
        const h = u.last_ip_hash || u.reg_ip_hash;
        return res.json({
          me: me.username, user: u,
          punishments: (await q('select * from public.punishments where user_id = $1 order by id desc', [id])).rows,
          notes: (await q('select * from public.user_notes where user_id = $1 order by id desc', [id])).rows,
          alts: h ? (await q(`select id, username from public."user" where id <> $1 and (last_ip_hash = $2 or reg_ip_hash = $2) limit 20`, [id, h])).rows : [],
          ipBanned: h ? (await q('select 1 from public.banned_ips where hash = $1', [h])).rowCount > 0 : false,
        });
      }
      if (tab === 'alts') {
        return res.json({ me: me.username, groups: (await q(`select last_ip_hash as hash,
          json_agg(json_build_object('id', id, 'username', username, 'banned', banned) order by id) as users
          from public."user" where last_ip_hash is not null group by last_ip_hash having count(*) > 1
          order by count(*) desc limit 100`)).rows });
      }
      if (tab === 'tx') {
        const uid = req.query.uid ? int(req.query.uid) : null;
        return res.json({ me: me.username, rows: (await q(`select t.*, u.username from public.transactions t
          left join public."user" u on u.id = t.user_id where ($1::int8 is null or t.user_id = $1::int8)
          order by t.id desc limit 100`, [uid])).rows });
      }
      return res.json({ me: me.username });
    }

    if (req.method !== 'POST' || !String(req.headers['content-type']).startsWith('application/json')) return res.status(405).end();
    const b = req.body || {};
    const bad = msg => res.status(400).json({ error: msg });

    switch (b.action) {
      case 'create_user': {
        if (!/^[A-Za-z0-9_]{3,20}$/.test(b.username || '') || String(b.password || '').length < 8) return bad('Name: 3-20 letters/digits, password: 8+ characters');
        if ((await q('select 1 from public."user" where lower(username) = lower($1)', [b.username])).rowCount) return bad('Name is taken');
        await q(`insert into public."user" (username, password, status, description) values ($1, $2, 1, '')`, [b.username, await bcrypt.hash(b.password, 10)]);
        await log('Created user', b.username);
        break;
      }
      case 'robux': case 'tickets': {
        const amount = int(b.amount), id = int(b.id);
        if (amount === null || id === null) return bad('Bad number');
        await q(`update public."user" set ${b.action} = greatest(0, ${b.action} + $1) where id = $2`, [amount, id]);
        await q('insert into public.transactions (user_id, currency, amount, reason) values ($1, $2, $3, $4)', [id, b.action, amount, 'Admin: ' + me.username]);
        await log('Gave ' + b.action, `user #${id}: ${amount}`);
        break;
      }
      case 'ban': case 'unban': case 'warn': {
        const id = int(b.id);
        if (id === null || id === Number(me.id)) return bad('You cannot do that to yourself');
        const reason = String(b.reason || '').slice(0, 200);
        if (b.action === 'ban') {
          const days = Math.min(Math.max(int(b.days) || 0, 0), 3650);
          await q(`update public."user" set banned = true, ban_until = case when $1::int > 0 then now() + make_interval(days => $1::int) end where id = $2`, [days, id]);
          await q('insert into public.punishments (user_id, action, moderator, reason, expires_at) values ($1, $2, $3, $4, case when $5::int > 0 then now() + make_interval(days => $5::int) end)',
            [id, days ? `Ban (${days}d)` : 'Ban (Forever)', me.username, reason, days]);
        } else if (b.action === 'unban') {
          await q('update public."user" set banned = false, ban_until = null where id = $1', [id]);
          await q(`insert into public.punishments (user_id, action, moderator, reason) values ($1, 'Unban', $2, $3)`, [id, me.username, reason]);
        } else {
          await q(`insert into public.punishments (user_id, action, moderator, reason) values ($1, 'Warn', $2, $3)`, [id, me.username, reason]);
        }
        await log('Moderation: ' + b.action, `user #${id} ${reason}`);
        break;
      }
      case 'reset_username': {
        const id = int(b.id);
        if (id === null || id === Number(me.id)) return bad('Not allowed');
        await q('update public."user" set username = $1 where id = $2', ['[Reset' + id + ']', id]);
        await log('Reset username', `user #${id}`);
        break;
      }
      case 'update_user': {
        const id = int(b.id);
        if (!/^[A-Za-z0-9_\[\]]{3,20}$/.test(b.username || '')) return bad('Bad username');
        if (id === 1 && b.username !== 'Syntax') return bad('The owner cannot be renamed');
        if ((await q('select 1 from public."user" where lower(username) = lower($1) and id <> $2', [b.username, id])).rowCount) return bad('Name is taken');
        await q('update public."user" set username = $1, description = $2 where id = $3', [b.username, String(b.description || '').slice(0, 1000), id]);
        if (b.password) {
          if (String(b.password).length < 8) return bad('Password: 8+ characters');
          await q('update public."user" set password = $1 where id = $2', [await bcrypt.hash(b.password, 10), id]);
        }
        await log('Updated user', `user #${id}`);
        break;
      }
      case 'add_note': {
        const text = String(b.text || '').trim().slice(0, 500);
        if (!text) return bad('Empty note');
        await q('insert into public.user_notes (user_id, author, text) values ($1, $2, $3)', [int(b.id), me.username, text]);
        break;
      }
      case 'delete_note': {
        await q('delete from public.user_notes where id = $1', [int(b.noteId)]);
        break;
      }
      case 'ban_ip': case 'unban_ip': {
        const u = (await q('select last_ip_hash, reg_ip_hash from public."user" where id = $1', [int(b.id)])).rows[0];
        const h = u && (u.last_ip_hash || u.reg_ip_hash);
        if (!h) return bad('No IP recorded for this user');
        if (b.action === 'ban_ip') await q('insert into public.banned_ips (hash) values ($1) on conflict do nothing', [h]);
        else await q('delete from public.banned_ips where hash = $1', [h]);
        await log(b.action === 'ban_ip' ? 'Banned IP' : 'Unbanned IP', `user #${b.id}`);
        break;
      }
      case 'decide_report': {
        const id = int(b.id);
        const r = (await q('select accused_id from public.reports where id = $1', [id])).rows[0];
        if (!r) return bad('Report not found');
        const punishment = ['none', 'warn', 'ban'].includes(b.punishment) ? b.punishment : 'none';
        if (punishment === 'ban' && Number(r.accused_id) === Number(me.id)) return bad('You cannot ban yourself');
        if (punishment === 'ban') await q('update public."user" set banned = true where id = $1', [r.accused_id]);
        await q(`update public.reports set status = 'Closed', decision = $1 where id = $2`, [punishment, id]);
        await log('Report decision', `report #${id}: ${punishment}`);
        break;
      }
      case 'dismiss_report': {
        await q(`update public.reports set status = 'Closed', decision = 'dismissed' where id = $1`, [int(b.id)]);
        await log('Report dismissed', `report #${b.id}`);
        break;
      }
      case 'create_code': {
        const code = String(b.code || '').trim().toUpperCase();
        if (!/^[A-Z0-9_-]{3,30}$/.test(code) || int(b.robux) === null || int(b.uses) === null) return bad('Bad code or numbers');
        if ((await q('select 1 from public.promo_codes where code = $1', [code])).rowCount) return bad('Code already exists');
        await q('insert into public.promo_codes (code, robux, uses_left) values ($1, $2, $3)', [code, int(b.robux), int(b.uses)]);
        await log('Created code', code);
        break;
      }
      case 'delete_code': {
        await q('delete from public.promo_codes where code = $1', [String(b.code)]);
        await log('Deleted code', String(b.code));
        break;
      }
      case 'create_item': {
        const name = String(b.name || '').trim().slice(0, 60);
        if (!name || int(b.price) === null || int(b.price) < 0) return bad('Name and price are required');
        const type = String(b.type || 'Hat').slice(0, 20);
        let file = null, summary = null, filename = null;
        if (b.data) {
          try { file = Buffer.from(String(b.data), 'base64'); } catch { return bad('Bad file'); }
          if (!file.length || file.length > 3200000) return bad('File must be 1 byte - 3 MB');
          filename = String(b.filename || 'file').slice(0, 80);
          if (type === 'Shirt' || type === 'Pants') {
            const png = file.length > 8 && file[0] === 0x89 && file[1] === 0x50 && file[2] === 0x4e && file[3] === 0x47;
            const jpg = file.length > 3 && file[0] === 0xff && file[1] === 0xd8 && file[2] === 0xff;
            if (!png && !jpg) return bad('Shirt and Pants need a PNG or JPG image (Roblox template)');
            if (file.length > 1500000) return bad('Image must be under 1.5 MB');
            summary = { kind: 'clothing', format: png ? 'png' : 'jpg' };
          } else if (type === 'Hat') {
            try { summary = inspectRbxm(file); } catch (e) { return bad(e.message || 'Cannot read this file'); }
          } else return bad('Files can only be added to Hat, Shirt and Pants');
        }
        const item = (await q('insert into public.catalog_items (name, type, price) values ($1, $2, $3) returning id', [name, type, int(b.price)])).rows[0];
        if (file) {
          await q('insert into public.item_files (item_id, filename, size, data, summary) values ($1, $2, $3, $4, $5)',
            [item.id, filename, file.length, file, JSON.stringify(summary)]);
        }
        await log('Created item', `${name} (#${item.id}${file ? ', ' + filename : ''})`);
        let model = null;
        if (file && type === 'Hat') {
          try { model = await saveHatModel(Number(item.id), file); }
          catch (e) { model = { ok: false, reason: e.message || 'download failed' }; }
        }
        return res.json({ ok: true, id: Number(item.id), model });
      }
      case 'delete_item': {
        await q('delete from public.item_files where item_id = $1', [int(b.id)]);
        await q('delete from public.item_thumbs where item_id = $1', [int(b.id)]);
        await q('delete from public.item_models where item_id = $1', [int(b.id)]);
        await q('delete from public.catalog_items where id = $1', [int(b.id)]);
        await log('Deleted item', `#${b.id}`);
        break;
      }
      case 'fetch_item_model': {
        const id = int(b.id);
        const f = (await q('select f.data from public.item_files f join public.catalog_items i on i.id = f.item_id where f.item_id = $1 and i.type = $2', [id, 'Hat'])).rows[0];
        if (!f) return bad('This item has no hat file');
        try { return res.json({ ok: true, model: await saveHatModel(id, Buffer.from(f.data)) }); }
        catch (e) { return res.json({ ok: true, model: { ok: false, reason: e.message || 'download failed' } }); }
      }
      case 'set_item_thumb': {
        const id = int(b.id);
        const img = String(b.image || '');
        if (!id || !img.startsWith('data:image/png;base64,') || img.length > 900000) return bad('Bad image (PNG, up to ~600 KB)');
        const png = Buffer.from(img.slice('data:image/png;base64,'.length), 'base64');
        if (png.length < 8 || png[0] !== 0x89 || png[1] !== 0x50 || png[2] !== 0x4e || png[3] !== 0x47) return bad('Not a PNG');
        if (!(await q('select 1 from public.catalog_items where id = $1', [id])).rowCount) return bad('No such item');
        await q(`insert into public.item_thumbs (item_id, png) values ($1, $2)
                 on conflict (item_id) do update set png = excluded.png, updated_at = now()`, [id, png]);
        if (/^[+-][xz]$/.test(String(b.front || ''))) await q('update public.item_models set front = $1 where item_id = $2', [b.front, id]);
        await log('Set item thumbnail', `#${id}`);
        break;
      }
      case 'mass_reward': {
        const cur = b.currency === 'tickets' ? 'tickets' : 'robux';
        const amount = int(b.amount);
        if (amount === null || amount === 0 || Math.abs(amount) > 1000000000) return bad('Bad amount');
        const r = await q(`with u as (update public."user" set ${cur} = greatest(0, ${cur} + $1::bigint)
          where not (banned and (ban_until is null or ban_until > now())) returning id)
          insert into public.transactions (user_id, currency, amount, reason) select id, $2::text, $1::bigint, $3::text from u`,
          [amount, cur, 'Mass reward: ' + me.username]);
        await log('Mass reward', `${amount} ${cur} to ${r.rowCount} users`);
        return res.json({ ok: true, count: r.rowCount });
      }
      case 'update_item': {
        const price = int(b.price);
        if (price === null || price < 0) return bad('Bad price');
        await q('update public.catalog_items set price = $1 where id = $2', [price, int(b.id)]);
        await log('Changed item price', `#${b.id}: ${price}`);
        break;
      }
      case 'create_package': {
        const name = String(b.name || '').trim().slice(0, 60);
        const price = int(b.price);
        if (!name || price === null || price < 0) return bad('Name and price are required');
        let file;
        try { file = Buffer.from(String(b.data || ''), 'base64'); } catch { return bad('Bad file'); }
        if (!file.length || file.length > 3200000) return bad('File must be 1 byte - 3 MB');
        let summary;
        try { summary = inspectRbxm(file); } catch (e) { return bad(e.message || 'Cannot read this file'); }
        const filename = String(b.filename || 'package.rbxm').slice(0, 80);
        const item = (await q(`insert into public.catalog_items (name, type, price) values ($1, 'Package', $2) returning id`, [name, price])).rows[0];
        await q('insert into public.item_files (item_id, filename, size, data, summary) values ($1, $2, $3, $4, $5)',
          [item.id, filename, file.length, file, JSON.stringify(summary)]);
        // Every body part of the rig becomes its own hidden catalog item (reachable by link, not listed)
        let parts = [];
        try { parts = extractParts(file); } catch (e) { console.error('extractParts failed', e); }
        for (const p of parts) {
          await q(`insert into public.catalog_items (name, type, price, description, hidden, parent_id, props) values ($1, $2, 0, $3, true, $4, $5)`,
            [p.name, p.type, 'Part of the ' + name + ' package', item.id, JSON.stringify(p.props)]);
        }
        await log('Imported package', `${name} (#${item.id}, ${summary.count} objects, ${parts.length} parts)`);
        return res.json({ ok: true, id: Number(item.id), parts: parts.length, summary });
      }
      default:
        return bad('Unknown action');
    }
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
}
