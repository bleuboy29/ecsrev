// положить в: services/2016-roblox-main/pages/admin.js
import React, { useEffect, useState } from 'react';

const blue = '#3b87d0';
const box = { border: '1px solid #ddd', borderRadius: 4, padding: '7px 10px', background: 'white' };
const button = { ...box, background: blue, borderColor: blue, color: 'white', cursor: 'pointer', fontWeight: 600 };
const cell = { padding: '12px', textAlign: 'left' };
const tag = color => ({ background: color, color: 'white', borderRadius: 4, padding: '2px 7px', fontSize: 11, marginLeft: 6 });
const date = d => (d ? new Date(d).toLocaleDateString() : '-');

export default function Admin() {
  const [filter, setFilter] = useState({ sort: 'ASC', column: 'id', limit: '25', search: '' });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState('find');
  const [selected, setSelected] = useState(null);
  const [amount, setAmount] = useState('100');
  const [newUser, setNewUser] = useState({ username: '', value: '' });

  async function load() {
    const r = await fetch('/api/panel?' + new URLSearchParams(filter));
    const d = await r.json();
    if (!r.ok) return setError(d.error);
    setError('');
    setData(d);
  }
  useEffect(() => { load(); }, []);

  async function act(body) {
    const r = await fetch('/api/panel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const d = await r.json();
    if (!r.ok) return alert(d.error);
    alert('Done');
    load();
  }

  const screen = { position: 'fixed', inset: 0, zIndex: 100000, background: '#f3f4f6', overflow: 'auto', color: '#333' };
  if (!data) return <div style={{ ...screen, padding: 40 }}>{error || 'Loading...'}</div>;

  const set = key => e => setFilter({ ...filter, [key]: e.target.value });
  const user = data.users.find(u => u.id === selected);
  const link = (id, text) => <p style={{ color: blue, cursor: 'pointer', fontWeight: page === id ? 700 : 400 }}
    onClick={() => setPage(id)}>{text}</p>;

  return <div style={screen}>
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '8px 20px', background: '#eee', flexWrap: 'wrap' }}>
      <b>Customer Service &amp; Moderation</b>
      <input style={box} placeholder='User name or ID' value={filter.search} onChange={set('search')} />
      <button style={button} onClick={() => { setPage('find'); load(); }}>Find user</button>
      <span style={{ marginLeft: 'auto' }}>Hi {data.me}<span style={tag('#7d55c7')}>Owner</span> | <a href='/home'>Back to site</a></span>
    </div>
    <div style={{ display: 'flex', gap: 20, padding: 14, flexWrap: 'wrap', alignItems: 'flex-start' }}>
      <div style={{ width: 180, background: 'white', border: '1px solid #ddd' }}>
        <div style={{ background: blue, color: 'white', padding: 12, fontWeight: 700 }}>Customer Service</div>
        <div style={{ padding: 12 }}>
          <b>User Admin</b>
          {link('find', 'Find user')}
          {link('create', 'Create user')}
        </div>
      </div>

      {page === 'create' ? <div>
        <h3>Create user</h3>
        <p><input style={box} placeholder='Username' value={newUser.username} onChange={e => setNewUser({ ...newUser, username: e.target.value })} /></p>
        <p><input style={box} type='password' placeholder='Password' value={newUser.value} onChange={e => setNewUser({ ...newUser, value: e.target.value })} /></p>
        <button style={button} onClick={() => act({ action: 'create', ...newUser })}>Create</button>
      </div> : <div style={{ flex: 1, minWidth: 300, overflowX: 'auto' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0 }}>Players</h3>
          <select style={box} value={filter.sort} onChange={set('sort')}><option>ASC</option><option>DESC</option></select>
          <select style={box} value={filter.column} onChange={set('column')}>
            {['id', 'username', 'created_at', 'robux', 'tickets'].map(c => <option key={c}>{c}</option>)}
          </select>
          <select style={box} value={filter.limit} onChange={set('limit')}><option>25</option><option>50</option><option>100</option></select>
          <button style={button} onClick={load}>Search</button>
        </div>

        {user && <div style={{ ...box, marginBottom: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <b>{user.username}</b>
          <input style={box} type='number' value={amount} onChange={e => setAmount(e.target.value)} />
          <button style={button} onClick={() => act({ action: 'robux', id: user.id, value: amount })}>Add RBX</button>
          <button style={button} onClick={() => act({ action: 'tickets', id: user.id, value: amount })}>Add TIX</button>
          <button style={{ ...button, background: '#e5503c', borderColor: '#e5503c' }}
            onClick={() => window.confirm('Are you sure?') && act({ action: user.banned ? 'unban' : 'ban', id: user.id })}>
            {user.banned ? 'Unban' : 'Ban'}
          </button>
          <small>A negative number takes currency away.</small>
        </div>}

        <table style={{ width: '100%', background: 'white', borderCollapse: 'collapse' }}>
          <thead style={{ background: blue, color: 'white' }}>
            <tr>{['#', 'Name', 'Created', 'Last Online', 'Status', 'RBX', 'TIX', ''].map((h, i) => <th key={i} style={cell}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {data.users.map(u => <tr key={u.id} style={{ borderBottom: '1px solid #eee' }}>
              <td style={cell}>{u.id}</td>
              <td style={cell}><a href={`/users/${u.id}/profile`}>{u.username}</a>{u.username === 'Syntax' && <span style={tag('#e5503c')}>Creator</span>}</td>
              <td style={cell}>{date(u.created_at)}</td>
              <td style={cell}>{date(u.last_online)}</td>
              <td style={cell}><span style={tag(u.banned ? '#e5503c' : '#5cb85c')}>{u.banned ? 'BANNED' : 'OK'}</span></td>
              <td style={cell}>R$ {Number(u.robux).toLocaleString()}</td>
              <td style={cell}>T$ {Number(u.tickets).toLocaleString()}</td>
              <td style={cell}><button style={{ ...box, cursor: 'pointer' }} onClick={() => setSelected(u.id)}>Manage</button></td>
            </tr>)}
          </tbody>
        </table>
      </div>}
    </div>
  </div>
}
