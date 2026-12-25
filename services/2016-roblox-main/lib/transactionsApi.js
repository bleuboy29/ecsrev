// История транзакций и сводка для /My/Money.aspx (таблица public.transactions)
const DAYS = { day: 1, week: 7, month: 30, year: 365 };
const PAGE = 25;

export async function handleTransactions(route, req, res, { pool, getSession }) {
  const m = route.match(/^economy\/v2\/users\/(\d+)\/(transactions|transaction-totals)$/);
  if (!m || req.method !== 'GET') return false;
  const session = getSession(req);
  const me = session ? Number(session.id) : null;
  // чужую историю смотреть нельзя
  if (!me || me !== Number(m[1])) {
    res.status(401).json({ errors: [{ code: 0, message: 'Unauthorized' }] });
    return true;
  }
  res.setHeader('Cache-Control', 'no-store');

  if (m[2] === 'transaction-totals') {
    const days = DAYS[req.query.timeFrame] || 1;
    const { rows } = await pool.query(
      `select coalesce(sum(amount) filter (where amount > 0), 0) as incoming,
              coalesce(sum(amount) filter (where amount < 0), 0) as outgoing
       from public.transactions t
       where user_id = $1 and currency = 'robux'
         and (to_jsonb(t)->>'created_at')::timestamptz > now() - make_interval(days => $2::int)`,
      [me, days]);
    res.status(200).json({
      salesTotal: 0, premiumStipendsTotal: 0, currencyPurchasesTotal: 0,
      tradeSystemEarningsTotal: 0, pendingRobuxTotal: 0, groupPayoutsTotal: 0,
      incomingRobuxTotal: Number(rows[0].incoming),
      outgoingRobuxTotal: Number(rows[0].outgoing),
    });
    return true;
  }

  // purchase = расходы, sale = поступления; остальные типы пока пустые
  const type = String(req.query.transactionType || 'purchase');
  if (type !== 'purchase' && type !== 'sale') {
    res.status(200).json({ previousPageCursor: null, nextPageCursor: null, data: [] });
    return true;
  }
  const cursor = /^\d+$/.test(String(req.query.cursor || '')) ? req.query.cursor : null;
  const { rows } = await pool.query(
    `select t.id, t.currency, t.amount, t.reason, to_jsonb(t)->>'created_at' as created
     from public.transactions t
     where t.user_id = $1 and t.amount ${type === 'purchase' ? '<' : '>'} 0
       and ($2::bigint is null or t.id < $2::bigint)
     order by t.id desc limit ${PAGE + 1}`, [me, cursor]);
  const page = rows.slice(0, PAGE);
  res.status(200).json({
    previousPageCursor: null,
    nextPageCursor: rows.length > PAGE ? String(page[page.length - 1].id) : null,
    data: page.map(r => {
      const bought = String(r.reason || '').match(/^Bought (.*) \(#\d+\)$/);
      return {
        id: Number(r.id),
        created: r.created || new Date().toISOString(),
        transactionType: type === 'purchase' ? 'Purchase' : 'Sale',
        agent: { id: 1, type: 'User', name: 'Syntax' },
        details: bought
          ? { type: 'RobloxProduct', name: bought[1] }
          : { text: r.reason || 'Transaction' },
        currency: { type: r.currency === 'tickets' ? 'Tickets' : 'Robux', amount: Number(r.amount) },
      };
    }),
  });
  return true;
}
