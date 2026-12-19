// services/2016-roblox-main/pages/api/friends.js
import { Pool } from 'pg';
import jwt from 'jsonwebtoken';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});
const int = v => (Number.isSafeInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
const shape = r => ({ id: Number(r.id), name: r.username, displayName: r.username, isOnline: false, hasVerifiedBadge: false });
const PAIR = '((requester = $1 and addressee = $2) or (requester = $2 and addressee = $1))';

export default async function handler(req, res) {
  const op = String(req.query.op || '');
  let me = null;
  try { me = Number(jwt.verify(req.cookies.session, process.env.JWT_SECRET).id); } catch {}
  const q = (text, args) => pool.query(text, args);
  try {
    if (req.method === 'GET') {
      if (op === 'friends') {
        const id = int(req.query.userId);
        if (!id) return res.status(400).json({ error: 'Bad id' });
        const { rows } = await q(
          `select u.id, u.username from public.friendships f
           join public."user" u on u.id = case when f.requester = $1 then f.addressee else f.requester end
           where f.status = 'accepted' and (f.requester = $1 or f.addressee = $1)
             and not (u.banned and (u.ban_until is null or u.ban_until > now()))
           order by u.username limit 200`, [id]);
        return res.json(rows.map(shape));
      }
      if (!me) return res.status(401).json({ error: 'Please log in' });
      if (op === 'count') {
        const r = await q(`select count(*) c from public.friendships where addressee = $1 and status = 'pending'`, [me]);
        return res.json({ count: Number(r.rows[0].c) });
      }
      if (op === 'requests') {
        const { rows } = await q(
          `select u.id, u.username from public.friendships f join public."user" u on u.id = f.requester
           where f.addressee = $1 and f.status = 'pending' order by f.id desc limit 100`, [me]);
        return res.json({ data: rows.map(shape), nextPageCursor: null, previousPageCursor: null });
      }
      if (op === 'status') {
        const other = int(req.query.userId);
        if (!other || other === me) return res.json({ status: 'NotFriends' });
        const f = (await q(`select requester, status from public.friendships where ${PAIR}`, [me, other])).rows[0];
        let status = 'NotFriends';
        if (f) status = f.status === 'accepted' ? 'Friends' : Number(f.requester) === me ? 'RequestSent' : 'RequestReceived';
        return res.json({ status });
      }
      return res.status(404).end();
    }

    if (req.method !== 'POST') return res.status(405).end();
    if (!me) return res.status(401).json({ error: 'Please log in' });
    const other = int((req.body || {}).userId);
    if (!other || other === me) return res.status(400).json({ error: 'Bad user' });
    const user = (await q(`select (banned and (ban_until is null or ban_until > now())) as banned from public."user" where id = $1`, [other])).rows[0];
    if (!user || user.banned) return res.status(404).json({ error: 'User not found' });
    const f = (await q(`select requester, status from public.friendships where ${PAIR}`, [me, other])).rows[0];

    if (op === 'request') {
      if (f && f.status === 'accepted') return res.status(400).json({ error: 'Already friends' });
      if (f && Number(f.requester) === me) return res.status(400).json({ error: 'Request already sent' });
      if (f) await q(`update public.friendships set status = 'accepted' where ${PAIR}`, [me, other]);
      else await q(`insert into public.friendships (requester, addressee) values ($1, $2)`, [me, other]);
    } else if (op === 'accept') {
      if (!f || f.status !== 'pending' || Number(f.requester) !== other) return res.status(400).json({ error: 'No request' });
      await q(`update public.friendships set status = 'accepted' where ${PAIR}`, [me, other]);
    } else if (op === 'decline') {
      await q(`delete from public.friendships where requester = $2 and addressee = $1 and status = 'pending'`, [me, other]);
    } else if (op === 'unfriend') {
      await q(`delete from public.friendships where ${PAIR} and (status = 'accepted' or requester = $1)`, [me, other]);
    } else {
      return res.status(404).end();
    }
    res.json({});
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
}
