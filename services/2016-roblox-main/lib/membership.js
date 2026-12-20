// Builders Club: тарифы, выплаты Robux и покупка. Все числа можно менять здесь.
export const FREE = { name: 'Free', daily: 1, hourly: 50 };
export const TIERS = {
  1: { name: 'Classic',    price: 450,  daily: 300,  hourly: 60 },
  2: { name: 'Turbo',      price: 1000, daily: 700,  hourly: 70 },
  3: { name: 'Outrageous', price: 2200, daily: 1500, hourly: 80 },
};
export const SIGNING_BONUS = 100;     // разовый бонус при первой покупке
export const MEMBERSHIP_DAYS = 30;    // на сколько дней покупается членство
export const MAX_HOURS_STORED = 24;   // сколько часов выплат копится, пока вы не заходили

export async function getTier(pool, userId) {
  const { rows } = await pool.query(
    `select membership_type from public.user_membership
     where user_id = $1 and (expires_at is null or expires_at > now())`, [userId]);
  return rows[0] ? Number(rows[0].membership_type) : 0;
}

// начисляет Robux за прошедшие часы и раз в 24 часа дневную выплату
export async function collectPayout(pool, userId) {
  const tier = await getTier(pool, userId);
  const plan = TIERS[tier] || FREE;
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('insert into public.user_payout (user_id) values ($1) on conflict do nothing', [userId]);
    const p = (await client.query(
      `select floor(extract(epoch from (now() - last_hourly)) / 3600)::int as hours,
              (last_daily is null or now() - last_daily >= interval '24 hours') as daily_due
       from public.user_payout where user_id = $1 for update`, [userId])).rows[0];
    const hours = Math.min(p.hours, MAX_HOURS_STORED);
    const amount = hours * plan.hourly + (p.daily_due ? plan.daily : 0);
    if (hours > 0) {
      await client.query(
        `update public.user_payout set last_hourly =
           case when $2 > $3 then now() else last_hourly + make_interval(hours => $2) end
         where user_id = $1`, [userId, p.hours, MAX_HOURS_STORED]);
    }
    if (p.daily_due) await client.query('update public.user_payout set last_daily = now() where user_id = $1', [userId]);
    if (amount > 0) await client.query('update public."user" set robux = robux + $1 where id = $2', [amount, userId]);
    await client.query('commit');
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}

export async function buyMembership(pool, userId, type) {
  const t = TIERS[type];
  if (!t) return { status: 400, message: 'Invalid membership' };
  const client = await pool.connect();
  try {
    await client.query('begin');
    const u = (await client.query('select robux from public."user" where id = $1 for update', [userId])).rows[0];
    if (!u) { await client.query('rollback'); return { status: 404, message: 'User not found' }; }
    const ex = (await client.query(
      'select membership_type, expires_at, expires_at > now() as active from public.user_membership where user_id = $1 for update',
      [userId])).rows[0];
    if (ex && ex.membership_type >= type && ex.expires_at === null) {
      await client.query('rollback');
      return { status: 400, message: 'You already have this membership permanently' };
    }
    if (Number(u.robux) < t.price) {
      await client.query('rollback');
      return { status: 400, message: 'Not enough Robux' };
    }
    const bonus = ex ? 0 : SIGNING_BONUS;
    await client.query('update public."user" set robux = robux - $1 + $2 where id = $3', [t.price, bonus, userId]);
    // продление того же тарифа добавляет дни к текущему сроку, смена тарифа считает с сегодняшнего дня
    const extend = ex && ex.active && ex.membership_type === type && ex.expires_at;
    await client.query(
      `insert into public.user_membership (user_id, membership_type, expires_at)
       values ($1, $2, ${extend ? '$4::timestamptz' : 'now()'} + make_interval(days => $3))
       on conflict (user_id) do update set membership_type = excluded.membership_type,
         expires_at = excluded.expires_at, updated_at = now()`,
      extend ? [userId, type, MEMBERSHIP_DAYS, ex.expires_at] : [userId, type, MEMBERSHIP_DAYS]);
    await client.query('commit');
    return { status: 200, bonus };
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}
