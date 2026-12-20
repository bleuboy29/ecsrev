import React, { useEffect, useState } from "react";
import Theme2016 from "../../components/theme2016";
import AuthenticationStore from "../../stores/authentication";
import request, { getFullUrl } from "../../lib/request";
import { getMembershipType } from "../../services/users";
import { getRobux } from "../../services/economy";
import { TIERS, FREE, SIGNING_BONUS, MEMBERSHIP_DAYS } from "../../lib/membership";

const colors = { 0: '#aaa', 1: '#00a2d8', 2: '#e58513', 3: '#d90000' };
const names = { 0: 'Free', 1: 'Classic', 2: 'Turbo', 3: 'Outrageous' };
const rows = [
  ['Daily Robux', [FREE.daily, ...[1, 2, 3].map(t => TIERS[t].daily)]],
  ['Robux per Hour', [FREE.hourly, ...[1, 2, 3].map(t => TIERS[t].hourly)]],
  ['Join Groups', [5, 10, 20, 100]],
  ['Create Groups', ['No', 10, 20, 100]],
  ['Signing Bonus', ['No', SIGNING_BONUS, SIGNING_BONUS, SIGNING_BONUS]],
  ['Paid Access', ['10%', '70%', '70%', '70%']],
];

const Page = () => {
  const auth = AuthenticationStore.useContainer();
  const [tier, setTier] = useState(0);
  const [robux, setRobux] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    if (!auth.userId) return;
    getMembershipType({ userId: auth.userId }).then(t => setTier(t === 4 ? 1 : t)).catch(() => {});
    getRobux().then(d => setRobux(d.robux)).catch(() => {});
  };
  useEffect(load, [auth.userId]);

  const buy = async (type) => {
    if (busy) return;
    setBusy(true); setMsg(null);
    try {
      const r = await request('POST', getFullUrl('premiumfeatures', '/v1/membership/purchase'), { type });
      setMsg({ ok: true, text: `You are now ${names[type]} Builders Club for ${MEMBERSHIP_DAYS} days!` + (r.data.bonus ? ` Signing bonus: R$${r.data.bonus}.` : '') });
      load();
      setTimeout(() => window.location.reload(), 1500);
    } catch (e) {
      const err = e.response && e.response.data && e.response.data.errors && e.response.data.errors[0];
      setMsg({ ok: false, text: err ? err.message : 'Something went wrong' });
    }
    setBusy(false);
  };

  const cell = { padding: '8px 4px', textAlign: 'center', borderTop: '1px solid #ddd', fontWeight: 600 };
  return <div className='container' style={{ background: '#fff', padding: '20px', maxWidth: 1000 }}>
    <h2 style={{ textAlign: 'center' }}>Builders Club</h2>
    <p style={{ textAlign: 'center' }}>
      Your membership: <b>{names[tier]}</b>{robux !== null && <> &nbsp;|&nbsp; Your Robux: <b>R${robux}</b></>}
    </p>
    {msg && <p style={{ textAlign: 'center', color: msg.ok ? 'green' : 'red', fontWeight: 600 }}>{msg.text}</p>}
    <table style={{ width: '100%' }}>
      <thead><tr>
        <th />
        {[0, 1, 2, 3].map(t => <th key={t} style={{ textAlign: 'center', padding: 10 }}>
          <div style={{ fontSize: 28, fontWeight: 400 }}>{names[t]}</div>
          <div style={{ width: 90, height: 90, borderRadius: '50%', background: colors[t], margin: '10px auto' }} />
        </th>)}
      </tr></thead>
      <tbody>
        {rows.map(([label, vals]) => <tr key={label}>
          <td style={{ ...cell, textAlign: 'left' }}>{label}</td>
          {vals.map((v, i) => <td key={i} style={cell}>{typeof v === 'number' && label !== 'Join Groups' && label !== 'Create Groups' ? 'R$' + v : v}</td>)}
        </tr>)}
        <tr>
          <td style={{ ...cell, textAlign: 'left' }}>Price ({MEMBERSHIP_DAYS} days)</td>
          <td style={cell}>Free</td>
          {[1, 2, 3].map(t => <td key={t} style={cell}>R${TIERS[t].price}</td>)}
        </tr>
        <tr>
          <td style={cell} />
          <td style={cell}>{tier === 0 ? 'Current' : ''}</td>
          {[1, 2, 3].map(t => <td key={t} style={cell}>
            {tier === t && <div style={{ marginBottom: 6 }}>Current</div>}
            <button className='btn btn-primary' disabled={busy} onClick={() => buy(t)}>
              {tier === t ? 'Renew' : 'Buy'}
            </button>
          </td>)}
        </tr>
      </tbody>
    </table>
    <p style={{ fontSize: 12, color: '#666', marginTop: 16 }}>
      Robux are paid out automatically while the site is open: a daily bonus and an hourly income for your membership.
    </p>
  </div>;
};

export default function Upgrade() {
  return <Theme2016><Page /></Theme2016>;
}

export const getStaticProps = () => ({ props: { title: 'Upgrade - ROBLOX' } });
