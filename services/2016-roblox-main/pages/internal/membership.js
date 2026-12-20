import React, { useEffect, useState } from "react";
import AuthenticationStore from "../../stores/authentication";
import request, { getFullUrl } from "../../lib/request";
import { getMembershipType } from "../../services/users";

// значение в списке -> уровень в базе (0 нет, 1 BC, 3 OBC, 4 Premium)
const options = [
  ['None', 0],
  ['BC', 1],
  ['OBC', 3],
  ['Premium', 4],
];

export default function MembershipPage() {
  const auth = AuthenticationStore.useContainer();
  const [value, setValue] = useState(0);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!auth.userId) return;
    getMembershipType({ userId: auth.userId }).then(setValue).catch(() => {});
  }, [auth.userId]);

  const submit = async () => {
    if (busy) return;
    setBusy(true); setMsg(null);
    try {
      await request('POST', getFullUrl('premiumfeatures', '/v1/membership/set'), { type: Number(value) });
      setMsg({ ok: true, text: 'Saved!' });
    } catch (e) {
      const err = e.response && e.response.data && e.response.data.errors && e.response.data.errors[0];
      setMsg({ ok: false, text: err ? err.message : 'Something went wrong' });
    }
    setBusy(false);
  };

  return <div style={{ position: 'fixed', inset: 0, zIndex: 100000, background: '#212529', overflow: 'auto', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ width: '100%', maxWidth: 442, padding: '0 16px', textAlign: 'left', position: 'relative' }}>
      <h2 style={{ fontWeight: 500, fontSize: 28, marginBottom: 12 }}>Builders Club Membership</h2>
      {!auth.isPending && !auth.userId ? <p>Please log in first.</p> : <>
        <select
          value={value}
          onChange={e => setValue(Number(e.target.value))}
          style={{ width: '100%', padding: '8px 10px', borderRadius: 4, border: '1px solid #ced4da', background: '#fff', color: '#212529', fontSize: 14 }}
        >
          {options.map(([label, v]) => <option key={v} value={v}>{label}</option>)}
        </select>
        <button
          onClick={submit}
          disabled={busy}
          style={{ marginTop: 22, padding: '6px 12px', background: '#0d6efd', color: '#fff', border: 0, borderRadius: 4, fontSize: 14, cursor: 'pointer' }}
        >Submit Changes</button>
        {msg && <p style={{ position: 'absolute', left: 16, top: '100%', marginTop: 14, color: msg.ok ? '#6ddc8b' : '#ff6b6b' }}>{msg.text}</p>}
      </>}
    </div>
  </div>;
}

export const getStaticProps = () => ({ props: { title: 'Membership - ROBLOX' } });
