// services/2016-roblox-main/pages/admin.js  (заменить)
import React, { useEffect, useState } from 'react';

const css = `
.adm{position:fixed;inset:0;z-index:100000;overflow:auto;background:#eaeef2;color:#212529;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
.adm a{color:#2a5f93;text-decoration:underline!important;cursor:pointer}
.adm *{box-sizing:border-box}
.adm-top{display:flex;overflow-x:auto;background:#fff;border-bottom:3px solid #2f6da4;padding-top:6px}
.adm-top button{flex:none;border:0;background:none;padding:14px 22px;font:inherit;color:#2a5f93;cursor:pointer;border-radius:4px 4px 0 0}
.adm-top button.on{background:#2f6da4;color:#fff;font-weight:600}
.adm-who{background:#fff;padding:12px 18px;color:#6c757d;border-bottom:1px solid #d9dde2}
.adm-main{padding:18px;max-width:1100px;margin:0 auto}
.adm h1{font-size:28px;margin:6px 0 18px}
.adm-card{background:#fff;border:1px solid #d9dde2;border-radius:4px;margin-bottom:20px;overflow:hidden}
.adm-card>h2{margin:0;background:#2f6da4;color:#fff;font-size:22px;font-weight:400;padding:16px 20px}
.adm-body{padding:18px 20px;overflow-x:auto}
.adm input,.adm select,.adm textarea{width:100%;font:inherit;padding:9px 12px;border:1px solid #cbd1d8;border-radius:4px;background:#fff;margin:4px 0 12px}
.adm label{color:#6c757d;display:block}
.adm .btn{font:inherit;padding:9px 18px;border-radius:4px;border:1px solid #2f6da4;background:#2f6da4;color:#fff;cursor:pointer}
.adm .btn:disabled{opacity:.5;cursor:default}
.adm .btn.red{background:#c0392b;border-color:#c0392b}
.adm .btn.light{background:#fff;color:#2a5f93}
.adm table{width:100%;border-collapse:collapse}
.adm th{text-align:left;color:#6c757d;font-weight:600;padding:10px;border-bottom:2px solid #d9dde2;white-space:nowrap}
.adm td{padding:10px;border-bottom:1px solid #eceff2;white-space:nowrap}
.adm .tag{display:inline-block;border-radius:5px;padding:2px 10px;font-size:14px;background:#9c7a1b;color:#fff}
.adm .tag.green{background:#2e7d4f}.adm .tag.red{background:#c0392b}.adm .tag.grey{background:#6c757d}
.adm .muted{color:#6c757d}
.adm .row{display:flex;gap:12px;flex-wrap:wrap}.adm .row>*{flex:1;min-width:140px}
.adm .seg{display:flex;border:1px solid #cbd1d8;border-radius:4px;overflow:hidden;margin:6px 0 12px}
.adm .seg button{flex:1;border:0;padding:10px;background:#fff;font:inherit;cursor:pointer;color:#6c757d}
.adm .seg button.on{background:#6c757d;color:#fff}
.adm .grid{display:grid;grid-template-columns:300px 1fr;gap:20px;align-items:start}
.adm .grid2{display:grid;grid-template-columns:1.2fr 1fr;gap:20px;align-items:start}
@media(max-width:800px){.adm .grid,.adm .grid2{grid-template-columns:1fr}}
.adm .avatar{width:100%;aspect-ratio:1;background:#eaeef2;border-radius:4px;display:flex;align-items:center;justify-content:center;margin-bottom:14px}
.adm .avatar img{width:55%;aspect-ratio:1;border-radius:50%;object-fit:cover;background:#bbb}
.adm .avatar i{width:55%;aspect-ratio:1;border-radius:50%;background:#bbb}
.adm .banner{background:#4a86bd;color:#fff;font-size:20px;padding:12px 20px;margin:-18px -20px 16px}
.adm .kv td:first-child{color:#6c757d;width:42%}
.adm .cl .adm-card{border:1px solid #bcc3cc;border-radius:3px;font-size:13px}
.adm .cl .adm-card>h2{background:#fff;color:#444;font-size:12px;font-weight:400;padding:4px 10px;border-bottom:1px solid #e1e5ea}
.adm .cl .adm-body{padding:8px 10px}
.adm .cl .sum{background:#afc3de;margin:-8px -10px;padding:8px 10px}
.adm .cl th{background:#4a86d0;color:#fff;font-size:12px;padding:5px 8px}
.adm .cl td{padding:5px 8px;font-size:13px}
.adm .cl .btn{padding:4px 10px;font-size:12px}
.adm .cl input,.adm .cl select,.adm .cl textarea{padding:4px 8px;font-size:13px}
.adm.desk{background:#eef1f4;font-size:14px}
.adm .dk-top{display:flex;align-items:center;gap:12px;padding:8px 20px;background:#eceeef;border-bottom:1px solid #d9dde2;flex-wrap:wrap}
.adm .dk-top b{font-size:15px;margin-right:8px}
.adm .dk-top input{width:210px;margin:0;padding:6px 10px;font-size:13px}
.adm .dk-who{margin-left:auto;font-size:14px}
.adm .dk-wrap{display:flex;align-items:flex-start;gap:20px;padding:14px}
.adm .dk-side{width:210px;flex:none;background:#fff;border:1px solid #d9dde2;border-radius:4px;overflow:hidden}
.adm .dk-side h3{margin:0;background:#3b87d0;color:#fff;font-size:15px;padding:14px}
.adm .dk-side section{padding:12px 14px;border-top:1px solid #eceff2}
.adm .dk-side section:first-of-type{border-top:0}
.adm .dk-side b{display:block;margin-bottom:6px}
.adm .dk-side a{display:block;padding:3px 0;text-decoration:none!important;font-size:14px}
.adm .dk-side a.on{font-weight:700}
.adm .dk-main{flex:1;min-width:0}
.desk .adm-card>h2{background:#3b87d0;font-size:16px;padding:10px 16px}
.desk .adm-body{padding:14px 16px}
.desk h1{font-size:24px;margin:4px 0 14px}
.desk .btn{background:#3b87d0;border-color:#3b87d0}
.desk .btn.red{background:#c0392b;border-color:#c0392b}
.desk .btn.light{background:#fff;color:#2a5f93;border-color:#cbd1d8}
.desk .tag{font-size:11px;padding:1px 7px}
.adm .dk-head{display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:14px}
.adm .dk-head h1{margin:0 14px 0 4px}
.adm .dk-head label{font-size:11px;text-transform:uppercase;letter-spacing:.3px}
.adm .dk-head input,.adm .dk-head select{margin:3px 0 0;padding:7px 10px;font-size:13px;width:150px}
.adm .dk-head .btn{margin-left:auto;padding:10px 44px;font-weight:600}
.adm .dk-table{background:#fff;border:1px solid #d9dde2;border-radius:4px;overflow-x:auto}
.desk .dk-table th{background:#3b87d0;color:#fff;font-size:12px;padding:10px 12px}
.desk .dk-table td{padding:10px 12px;font-size:13px}
.desk .dk-table .btn.light{padding:4px 12px;font-size:12px;color:#444;background:#f6f7f8}
.adm pre{margin:0;font:16px ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap}
`;
const TABS = [['users', 'Users'], ['codes', 'Codes'], ['rewards', 'Rewards'], ['reports', 'Reports'], ['alts', 'Alts'], ['tx', 'Transactions'], ['catalog', 'Catalog'], ['games', 'Games'], ['system', 'System'], ['security', 'Security']];
const fmt = d => (d ? new Date(d).toLocaleDateString() : '-');
const num = n => Number(n).toLocaleString();

async function call(body) {
  const r = await fetch('/api/panel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { alert(d.error || 'Error'); return false; }
  return true;
}
const Card = ({ title, children }) => <div className='adm-card'><h2>{title}</h2><div className='adm-body'>{children}</div></div>;

function CreateUser({ reload }) {
  const [nu, setNu] = useState({ username: '', password: '' });
  return <Card title='Create user'>
    <label>Username</label><input value={nu.username} onChange={e => setNu({ ...nu, username: e.target.value })} />
    <label>Password</label><input type='password' value={nu.password} onChange={e => setNu({ ...nu, password: e.target.value })} />
    <button className='btn' onClick={async () => { if (await call({ action: 'create_user', ...nu })) { setNu({ username: '', password: '' }); reload(); } }}>Create</button>
  </Card>;
}

function Users({ data, reload, filter, setFilter, wide }) {
  const [sel, setSel] = useState(null);
  const set = k => e => setFilter({ ...filter, [k]: e.target.value });
  if (sel) return <Manage id={sel} onBack={next => { setSel(next || null); if (!next) reload(); }} />;
  const table = <table><thead><tr>{['#', 'Name', 'Created', 'Last Online', 'Status', 'RBX', 'TIX', ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
    <tbody>{data.users.map(x => <tr key={x.id}>
      <td>{x.id}</td><td><a href={`/users/${x.id}/profile`}>{x.username}</a>{x.username === 'Syntax' && <> <span className='tag red'>Creator</span></>}</td>
      <td>{fmt(x.created_at)}</td><td>{fmt(x.last_online)}</td>
      <td><span className={'tag ' + (x.banned ? 'red' : 'green')}>{x.banned ? 'Banned' : 'OK'}</span></td>
      <td>R${num(x.robux)}</td><td>T${num(x.tickets)}</td>
      <td><button className='btn light' onClick={() => setSel(x.id)}>Manage</button></td></tr>)}</tbody></table>;
  const sorts = <>
    <div><label>Sort</label><select value={filter.sort} onChange={set('sort')}><option>ASC</option><option>DESC</option></select></div>
    <div><label>Sort column</label><select value={filter.column} onChange={set('column')}>{['id', 'username', 'created_at', 'robux', 'tickets'].map(c => <option key={c}>{c}</option>)}</select></div>
    <div><label>Limit</label><select value={filter.limit} onChange={set('limit')}><option>25</option><option>50</option><option>100</option></select></div></>;
  if (wide) return <>
    <div className='dk-head'>
      <h1>Players</h1>{sorts}
      <div><label>Search</label><input placeholder='Name or ID' value={filter.search} onChange={set('search')} /></div>
      <button className='btn' onClick={reload}>Search</button>
    </div>
    <div className='dk-table'>{table}</div>
  </>;
  return <>
    <h1>Players</h1>
    <Card title='Find user'>
      <div className='row'><div><label>Search</label><input placeholder='Name or ID' value={filter.search} onChange={set('search')} /></div>{sorts}</div>
      <button className='btn' onClick={reload}>Search</button>
    </Card>
    <Card title='Players'>{table}</Card>
    <CreateUser reload={reload} />
  </>;
}

function Manage({ id, onBack }) {
  const [d, setD] = useState(null);
  const [view, setView] = useState('summary');
  const [edit, setEdit] = useState({ username: '', description: '', password: '' });
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('100');
  const [days, setDays] = useState('0');
  const [reason, setReason] = useState('');

  async function load() {
    const r = await fetch('/api/panel?tab=user&id=' + id);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { alert(j.error || 'Error'); onBack(); return; }
    setD(j);
    setEdit({ username: j.user.username, description: j.user.description || '', password: '' });
  }
  useEffect(() => { load(); }, [id]);
  if (!d) return <p className='muted'>Loading...</p>;

  const u = d.user;
  const act = async body => { if (await call({ ...body, id })) load(); };
  const ago = x => { const n = Math.floor((Date.now() - new Date(x)) / 86400000); return n < 1 ? 'today' : n + ' days ago'; };
  const owner = Number(u.id) === 1;

  const Summary = <Card title='User Summary'>
    {owner && <div className='banner'>This user is staff and cannot be moderated.</div>}
    <p>Joined {ago(u.created_at)} ({new Date(u.created_at).toLocaleString()})<br />Last online: {u.last_online ? new Date(u.last_online).toLocaleString() : 'never'}</p>
    <p><span className='tag green'>{num(u.robux)} Robux</span> <span className='tag'>{num(u.tickets)} Tix</span></p>
    <table className='kv'><tbody>
      <tr><td>User ID</td><td>{u.id}</td></tr>
      <tr><td>Status</td><td><span className={'tag ' + (u.banned ? 'red' : 'green')}>{u.banned ? 'Banned' : 'Account OK'}</span>{u.banned && u.ban_until && <> until {fmt(u.ban_until)}</>}</td></tr>
      <tr><td>Created</td><td>{fmt(u.created_at)}</td></tr>
    </tbody></table>
  </Card>;

  const Security = <Card title='IP data'>
    <table className='kv'><tbody>
      <tr><td>Registration IP</td><td><code>{u.reg_ip_hash || '-'}</code></td></tr>
      <tr><td>Last IP</td><td><code>{u.last_ip_hash || '-'}</code></td></tr>
      <tr><td>IP status</td><td><span className={d.ipBanned ? 'tag red' : 'muted'}>{d.ipBanned ? 'Banned' : 'Clear'}</span></td></tr>
      <tr><td>Same IP accounts</td><td>{d.alts.length ? d.alts.map(a => <span key={a.id}><a onClick={() => { window.scrollTo(0, 0); onBack(a.id); }}>{a.username}</a>{' '}</span>) : <span className='muted'>None</span>}</td></tr>
    </tbody></table>
    <p className='muted'>IPs are stored only as short hashes: they can be compared, not read back.</p>
    <button className='btn red' disabled={owner || !(u.last_ip_hash || u.reg_ip_hash)} onClick={() => act({ action: d.ipBanned ? 'unban_ip' : 'ban_ip' })}>{d.ipBanned ? 'Unban IP' : 'Ban IP'}</button>
  </Card>;

  const Punish = <Card title='Punishments'>
    {!d.punishments.length ? <p className='muted'>No punishments.</p> : <table><thead><tr>{['ID', 'Action', 'Moderator', 'Created', 'Reason'].map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{d.punishments.map(p => <tr key={p.id}><td>{p.id}</td><td>{p.action}</td><td>{p.moderator}</td><td>{fmt(p.created_at)}</td><td>{p.reason}</td></tr>)}</tbody></table>}
  </Card>;

  const Moderate = <Card title='Moderate'>
    <div className='row'>
      <div><label>Reason</label><input value={reason} onChange={e => setReason(e.target.value)} /></div>
      <div><label>Ban length</label><select value={days} onChange={e => setDays(e.target.value)}>{[['0', 'Forever'], ['1', '1 day'], ['3', '3 days'], ['7', '7 days'], ['30', '30 days']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
    </div>
    <div className='row' style={{ justifyContent: 'flex-start' }}>
      <button className='btn light' disabled={owner || !u.banned} onClick={() => act({ action: 'unban', reason })}>Unban</button>
      <button className='btn' disabled={owner} onClick={() => act({ action: 'warn', reason })}>Warn</button>
      <button className='btn red' disabled={owner} onClick={() => window.confirm('Ban this user?') && act({ action: 'ban', days, reason })}>Ban</button>
      <button className='btn light' disabled={owner} onClick={() => window.confirm('Reset username?') && act({ action: 'reset_username' })}>Reset user name</button>
    </div>
  </Card>;

  const Update = <Card title='Update User'>
    <label>User Name</label><input value={edit.username} onChange={e => setEdit({ ...edit, username: e.target.value })} />
    <label>User Blurb</label><textarea rows='3' value={edit.description} onChange={e => setEdit({ ...edit, description: e.target.value })} />
    <label>New password (leave empty to keep)</label><input type='password' value={edit.password} onChange={e => setEdit({ ...edit, password: e.target.value })} />
    <button className='btn' onClick={() => act({ action: 'update_user', ...edit })}>Save</button>
  </Card>;

  const Badges = <Card title='Badges and settings'>
    <table className='kv'><tbody><tr><td>Robux</td><td>{num(u.robux)}</td></tr><tr><td>Tickets</td><td>{num(u.tickets)}</td></tr></tbody></table>
    <label>Amount (negative takes away)</label><input type='number' value={amount} onChange={e => setAmount(e.target.value)} />
    <div className='row' style={{ justifyContent: 'flex-start' }}>
      <button className='btn' onClick={() => act({ action: 'robux', amount })}>Give Robux</button>
      <button className='btn' onClick={() => act({ action: 'tickets', amount })}>Give Tickets</button>
    </div>
  </Card>;

  const Notes = <Card title='User notes'>
    <textarea rows='2' value={note} onChange={e => setNote(e.target.value)} placeholder='Add a note' />
    <button className='btn' onClick={async () => { if (await call({ action: 'add_note', id, text: note })) { setNote(''); load(); } }}>+</button>
    {d.notes.map(n => <p key={n.id}><b>{n.author}</b> <span className='muted'>{fmt(n.created_at)}</span> <a onClick={async () => { if (await call({ action: 'delete_note', noteId: n.id })) load(); }}>delete</a><br />{n.text}</p>)}
  </Card>;

  const Classic = <Card title='Account Summary'><div className='sum'><table className='kv'><tbody>
    <tr><td>User Name:</td><td>{u.username}</td></tr><tr><td>User ID:</td><td>{u.id}</td></tr>
    <tr><td>Moderation Status:</td><td>{u.banned ? <span style={{ color: '#c0392b' }}>Banned</span> : 'OK'}</td></tr>
    <tr><td>Staff Role:</td><td>{owner ? 'Owner' : 'NO'}</td></tr>
    <tr><td></td><td><a href={`/users/${u.id}/profile`}>User homepage</a></td></tr></tbody></table></div></Card>;

  return <>
    <p><a onClick={() => onBack()}>← Players</a></p>
    <h1>{u.username} <span className='tag grey'>#{u.id}</span></h1>
    <div className='seg' style={{ maxWidth: 320 }}>{[['summary', 'Summary'], ['classic', 'Classic']].map(([k, t]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{t}</button>)}</div>
    {view === 'summary' ? <>
      <div className='grid'>
        <Card title={u.username}>
          <div className='avatar'><img src={`/api/avatar-image?id=${u.id}&type=headshot`} alt='' onError={e => { e.currentTarget.style.display = 'none'; e.currentTarget.nextSibling.style.display = 'block'; }} /><i style={{ display: 'none' }} /></div>
          <span className={'tag ' + (owner ? '' : 'grey')}>{owner ? 'Owner' : 'Player'}</span> <span className={'tag ' + (u.banned ? 'red' : 'green')}>{u.banned ? 'Banned' : 'Account OK'}</span>
          <p><a href={`/users/${u.id}/profile`}>View Profile</a></p>
        </Card>
        <div>{Summary}{Security}</div>
      </div>
      <div className='grid2'><div>{Moderate}{Punish}</div><div>{Update}{Badges}{Notes}</div></div>
    </> : <div className='cl'>
      <div className='grid2'>
        <div>{Classic}{Punish}{Moderate}{Security}</div>
        <div>{Notes}{Update}{Badges}</div>
      </div>
    </div>}
  </>;
}


function MassReward({ reload }) {
  const [f, setF] = useState({ currency: 'robux', amount: '100' });
  return <>
    <h1>Mass reward</h1>
    <Card title='Reward all active players'>
      <div className='row'>
        <div><label>Currency</label><select value={f.currency} onChange={e => setF({ ...f, currency: e.target.value })}><option value='robux'>Robux</option><option value='tickets'>Tickets</option></select></div>
        <div><label>Amount (negative takes away)</label><input type='number' value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></div>
      </div>
      <button className='btn' onClick={async () => {
        if (!window.confirm('Give ' + f.amount + ' ' + f.currency + ' to ALL non-banned players?')) return;
        const r = await fetch('/api/panel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'mass_reward', ...f }) });
        const d = await r.json().catch(() => ({}));
        alert(r.ok ? 'Done: ' + d.count + ' players' : d.error || 'Error');
      }}>Give to everyone</button>
    </Card>
  </>;
}

function Alts({ data }) {
  return <>
    <h1>Scan for alts</h1>
    <Card title='Accounts sharing an IP'>
      {!data.groups.length ? <p className='muted'>No matches.</p> : <table><thead><tr>{['IP hash', 'Accounts'].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{data.groups.map(g => <tr key={g.hash}><td><code>{g.hash}</code></td>
          <td style={{ whiteSpace: 'normal' }}>{g.users.map(u => <span key={u.id}><a href={`/users/${u.id}/profile`}>{u.username}</a>{u.banned && <> <span className='tag red'>Banned</span></>}{'  '}</span>)}</td></tr>)}</tbody></table>}
    </Card>
  </>;
}

function Transactions({ data }) {
  const [rows, setRows] = useState(data.rows);
  const [uid, setUid] = useState('');
  async function search() {
    const r = await fetch('/api/panel?' + new URLSearchParams({ tab: 'tx', uid }));
    const d = await r.json().catch(() => ({}));
    if (r.ok) setRows(d.rows);
  }
  return <>
    <h1>User transactions</h1>
    <Card title='Filter'>
      <label>User ID (empty = everyone)</label><input value={uid} onChange={e => setUid(e.target.value)} />
      <button className='btn' onClick={search}>Search</button>
    </Card>
    <Card title='Transactions'>
      {!rows.length ? <p className='muted'>No transactions.</p> : <table><thead><tr>{['Time', 'User', 'Currency', 'Amount', 'Reason'].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(t => <tr key={t.id}><td>{new Date(t.created_at).toLocaleString()}</td><td>{t.username || '#' + t.user_id}</td><td>{t.currency}</td>
          <td style={{ color: Number(t.amount) < 0 ? '#c0392b' : '#2e7d4f' }}>{Number(t.amount) > 0 ? '+' : ''}{num(t.amount)}</td><td>{t.reason}</td></tr>)}</tbody></table>}
    </Card>
  </>;
}

function Reports({ data, reload }) {
  const [open, setOpen] = useState(null);
  const [pun, setPun] = useState('none');
  const r = data.reports.find(x => x.id === open);
  if (r) return <>
    <p><a onClick={() => setOpen(null)}>← Reports</a></p>
    <h1>Report #{r.id} <span className={'tag ' + (r.status === 'Open' ? '' : 'grey')}>{r.status}</span></h1>
    <Card title={r.kind + (r.accused_name ? ' by ' + r.accused_name : '')}><pre>{r.content || '(empty)'}</pre></Card>
    <Card title='Details'>
      <p><b>Reason:</b> {r.reason}</p><p><b>Reporter says:</b> {r.says || '-'}</p>
      <p className='muted'>Reported {fmt(r.created_at)} by {r.reporter_name || 'unknown'}</p>
    </Card>
    <Card title='Accused'><p><a href={`/users/${r.accused_id}/profile`}>{r.accused_name || 'unknown'}</a> #{r.accused_id} · {r.accused_open} open report(s)</p></Card>
    {r.status === 'Open' && <Card title='Decision'>
      <label>Punishment</label>
      <div className='seg'>{[['none', 'None'], ['warn', 'Warn'], ['ban', 'Ban']].map(([k, t]) => <button key={k} className={pun === k ? 'on' : ''} onClick={() => setPun(k)}>{t}</button>)}</div>
      <div className='row' style={{ justifyContent: 'flex-start' }}>
        <button className='btn' onClick={async () => { if (await call({ action: 'decide_report', id: r.id, punishment: pun })) { setOpen(null); reload(); } }}>Apply</button>
        <button className='btn light' onClick={async () => { if (await call({ action: 'dismiss_report', id: r.id })) { setOpen(null); reload(); } }}>Nothing wrong</button>
      </div>
    </Card>}
  </>;
  return <>
    <h1>Reports</h1>
    <Card title='Queue'>
      {!data.reports.length ? <p className='muted'>No reports.</p> : <table><thead><tr>{['#', 'Type', 'Accused', 'Reason', 'Date', 'Status'].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{data.reports.map(x => <tr key={x.id}><td><a onClick={() => setOpen(x.id)}>#{x.id}</a></td><td>{x.kind}</td><td>{x.accused_name || '-'}</td><td>{x.reason}</td><td>{fmt(x.created_at)}</td>
          <td><span className={'tag ' + (x.status === 'Open' ? '' : 'grey')}>{x.status}</span></td></tr>)}</tbody></table>}
    </Card>
  </>;
}

function Codes({ data, reload }) {
  const [f, setF] = useState({ code: '', robux: '100', uses: '1' });
  return <>
    <h1>Promo codes</h1>
    <Card title='Create code'>
      <div className='row'>
        <div><label>Code</label><input value={f.code} onChange={e => setF({ ...f, code: e.target.value })} /></div>
        <div><label>Robux</label><input type='number' value={f.robux} onChange={e => setF({ ...f, robux: e.target.value })} /></div>
        <div><label>Uses</label><input type='number' value={f.uses} onChange={e => setF({ ...f, uses: e.target.value })} /></div>
      </div>
      <button className='btn' onClick={async () => { if (await call({ action: 'create_code', ...f })) reload(); }}>Create</button>
      <p className='muted'>Codes are stored; redeeming them on the site is not built yet.</p>
    </Card>
    <Card title='Codes'>
      {!data.codes.length ? <p className='muted'>No codes.</p> : <table><thead><tr>{['Code', 'Robux', 'Uses left', ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
        <tbody>{data.codes.map(c => <tr key={c.code}><td>{c.code}</td><td>R${num(c.robux)}</td><td>{c.uses_left}</td>
          <td><button className='btn light' onClick={async () => { if (await call({ action: 'delete_code', code: c.code })) reload(); }}>Delete</button></td></tr>)}</tbody></table>}
    </Card>
  </>;
}

function ImportPackage({ reload }) {
  const [f, setF] = useState({ name: '', price: '0' });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function send() {
    if (!file) return alert('Choose a .rbxm file');
    setBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
      const r = await fetch('/api/panel', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_package', name: f.name, price: f.price, filename: file.name, data: btoa(bin) }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) alert(d.error || 'Error (the file may be too big, limit is about 3 MB)');
      else { setResult(d.summary); reload(); }
    } finally { setBusy(false); }
  }
  const s = result;
  return <Card title='Import package (.rbxm)'>
    <div className='row'>
      <div><label>Name</label><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
      <div><label>Price (Robux)</label><input type='number' value={f.price} onChange={e => setF({ ...f, price: e.target.value })} /></div>
    </div>
    <label>File (.rbxm or .rbxmx, up to 3 MB)</label>
    <input type='file' accept='.rbxm,.rbxmx' onChange={e => setFile(e.target.files[0] || null)} />
    <button className='btn' disabled={busy} onClick={send}>{busy ? 'Importing...' : 'Import package'}</button>
    <p className='muted'>Only upload files you made or have the right to use.</p>
    {s && <div>
      <p><b>Imported:</b> {s.count} objects ({s.format}). Humanoid: {s.humanoid ? 'yes' : 'no'} · R6 body parts: {s.r6 ? 'all 6' : 'incomplete'} · R15: {s.r15 ? 'yes' : 'no'} · Shirt: {s.shirt ? 'yes' : 'no'} · Pants: {s.pants ? 'yes' : 'no'} · Accessories: {s.accessories}</p>
      <pre>{s.names.join('\n')}</pre>
    </div>}
  </Card>;
}

async function fileToBase64(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(bin);
}


function loadScriptOnce(src) {
  return new Promise((ok, bad) => {
    if (document.querySelector('script[src="' + src + '"]')) return ok();
    const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = bad; document.head.appendChild(el);
  });
}
// any picture -> 420x420 PNG (kept in proportion)
function imageToPng(file) {
  return new Promise((ok, bad) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 420;
      const k = Math.min(420 / im.width, 420 / im.height), w = im.width * k, h = im.height * k;
      c.getContext('2d').drawImage(im, (420 - w) / 2, (420 - h) / 2, w, h);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/png'));
    };
    im.onerror = () => bad(new Error('Cannot read the image'));
    im.src = url;
  });
}
// draws the picture from the model that the server saved (downloaded from the .rbxm). Returns a PNG or null.
async function renderSavedModel(id, askFront) {
  const r = await fetch('/api/item-model?id=' + id);
  if (!r.ok) return null;
  const d = await r.json();
  let front = d.front || '-z';
  if (askFront) front = (window.prompt('Which side is the FRONT of the item? -z, +z, +x or -x', front) || front).trim();
  await loadScriptOnce('/item-renderer.js');
  const png = await window.ItemRenderer.render({ objText: d.obj, textureUrl: d.hasTexture ? '/api/item-model?id=' + id + '&tex=1' : null, front });
  return { png, front };
}
async function quietCall(body) {
  const r = await fetch('/api/panel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { ok: r.ok, data: await r.json().catch(() => ({})) };
}
// automatic way: model is already saved, or the server downloads it from the .rbxm, then the picture is drawn and saved
async function autoThumb(id, hasModel, askFront) {
  let reason = '';
  if (!hasModel) {
    const q = await quietCall({ action: 'fetch_item_model', id });
    if (!q.ok || !q.data.model || !q.data.model.ok) return { done: false, reason: (q.data.model && q.data.model.reason) || q.data.error || 'no model' };
  }
  const r = await renderSavedModel(id, askFront);
  if (!r) return { done: false, reason: 'model not found' };
  const s = await quietCall({ action: 'set_item_thumb', id, image: r.png, front: r.front });
  return { done: s.ok, reason: s.data.error || reason };
}
// manual way: pick .obj (+ texture) or a ready picture
function pickAndUploadThumb(id, reload) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.multiple = true; inp.accept = '.obj,.png,.jpg,.jpeg,image/png,image/jpeg';
  inp.onchange = async () => {
    try {
      const files = [...inp.files];
      const obj = files.find(f => /\.obj$/i.test(f.name));
      const img = files.find(f => /\.(png|jpe?g)$/i.test(f.name));
      let png = null;
      if (obj) {
        const front = (window.prompt('Which side is the FRONT of the item in the model? -z (default), +z, +x or -x', '-z') || '-z').trim();
        await loadScriptOnce('/item-renderer.js');
        png = await window.ItemRenderer.render({ objText: await obj.text(), textureUrl: img ? URL.createObjectURL(img) : null, front });
      } else if (img) png = await imageToPng(img);
      if (png && await call({ action: 'set_item_thumb', id, image: png })) reload();
    } catch (e) { alert(e.message || 'Render failed'); }
  };
  inp.click();
}
async function renderButton(item, reload) {
  if (item.type === 'Hat' && item.filename) {
    const r = await autoThumb(item.id, item.has_model, item.has_model);
    if (r.done) return reload();
    if (!window.confirm('Could not make the picture automatically (' + r.reason + ').\nPick a .obj / picture file yourself?')) return;
  }
  pickAndUploadThumb(item.id, reload);
}

function Catalog({ data, reload }) {
  const [f, setF] = useState({ name: '', type: 'Hat', price: '0' });
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const isClothes = f.type === 'Shirt' || f.type === 'Pants';
  const takesFile = isClothes || f.type === 'Hat';
  async function create() {
    setBusy(true);
    try {
      const body = { action: 'create_item', ...f };
      if (takesFile && file) { body.filename = file.name; body.data = await fileToBase64(file); }
      const res = await quietCall(body);
      if (!res.ok) { alert(res.data.error || 'Error'); return; }
      setF({ ...f, name: '' }); setFile(null); setFileKey(k => k + 1);
      if (f.type === 'Hat' && file && res.data.id) {
        const t = await autoThumb(res.data.id, !!(res.data.model && res.data.model.ok), false);
        if (!t.done) alert('Item created, but the picture was not made automatically (' + (t.reason || (res.data.model && res.data.model.reason) || 'unknown') + ').\nPress Render next to the item to add it by hand.');
      }
      reload();
    } finally { setBusy(false); }
  }
  return <>
    <h1>Catalog</h1>
    <Card title='Create item'>
      <div className='row'>
        <div><label>Name</label><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
        <div><label>Type</label><select value={f.type} onChange={e => { setF({ ...f, type: e.target.value }); setFile(null); setFileKey(k => k + 1); }}>{['Hat', 'Shirt', 'Pants', 'Face', 'Gear'].map(t => <option key={t}>{t}</option>)}</select></div>
        <div><label>Price (Robux)</label><input type='number' value={f.price} onChange={e => setF({ ...f, price: e.target.value })} /></div>
      </div>
      {takesFile && <>
        <label>{isClothes ? 'Image (.png or .jpg, Roblox ' + f.type.toLowerCase() + ' template 585x559, up to 1.5 MB)' : 'File (.rbxm or .rbxmx, up to 3 MB)'}</label>
        <input key={fileKey} type='file' accept={isClothes ? '.png,.jpg,.jpeg,image/png,image/jpeg' : '.rbxm,.rbxmx'} onChange={e => setFile(e.target.files[0] || null)} />
        {isClothes && <p className='muted'>The picture is put on the avatar body (torso, arms, legs) when a player wears it.</p>}
      </>}
      <button className='btn' disabled={busy} onClick={create}>{busy ? 'Creating...' : 'Create item'}</button>
    </Card>
    <ImportPackage reload={reload} />
    <Card title='Items'>
      {!data.items.length ? <p className='muted'>No items.</p> : <table><thead><tr>{['#', 'Name', 'Type', 'Price', ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
        <tbody>{data.items.map(i => <tr key={i.id}><td>{i.id}</td><td><img src={'/api/item-thumb?id=' + i.id} width='40' height='40' style={{ verticalAlign: 'middle', marginRight: 6, background: '#fff' }} onError={e => { e.target.style.display = 'none'; }} />{i.name}</td><td>{i.type}{i.summary && <> <span className='muted'>({i.summary.kind === 'clothing' ? i.summary.format + ' image' : i.summary.count + ' objects'}, {Math.round(i.size / 1024)} KB)</span> {i.summary.kind === 'clothing' ? <a href={'/api/item-image?id=' + i.id} target='_blank'>image</a> : <a href={'/api/package?id=' + i.id}>file</a>}</>}</td><td>R${num(i.price)}</td>
          <td><button className='btn light' onClick={async () => { const p = window.prompt('New price for ' + i.name, i.price); if (p !== null && await call({ action: 'update_item', id: i.id, price: p })) reload(); }}>Price</button> <button className='btn light' onClick={() => renderButton(i, reload)}>Re Render</button> <button className='btn light' onClick={async () => { if (await call({ action: 'delete_item', id: i.id })) reload(); }}>Delete</button></td></tr>)}</tbody></table>}
    </Card>
  </>;
}

function System({ data }) {
  const s = data.stats;
  return <><h1>System</h1><Card title='Statistics'><table><tbody>
    <tr><td>Users</td><td>{num(s.users)}</td></tr><tr><td>Banned users</td><td>{num(s.banned)}</td></tr>
    <tr><td>Open reports</td><td>{num(s.reports)}</td></tr><tr><td>Robux in circulation</td><td>R${num(s.robux)}</td></tr></tbody></table></Card></>;
}

function Security({ data }) {
  return <><h1>Security</h1><Card title='Admin log'>
    {!data.log.length ? <p className='muted'>Nothing yet.</p> : <table><thead><tr>{['Time', 'Who', 'Action', 'Details'].map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{data.log.map(l => <tr key={l.id}><td>{new Date(l.created_at).toLocaleString()}</td><td>{l.actor}</td><td>{l.action}</td><td>{l.detail}</td></tr>)}</tbody></table>}
  </Card></>;
}

const GROUPS = [
  ['User Admin', [['users', 'Find user'], ['create', 'Create user'], ['alts', 'Scan for alts'], ['tx', 'User transactions']]],
  ['Moderation', [['reports', 'Reports'], ['security', 'Admin log']]],
  ['Billing', [['rewards', 'Mass reward'], ['codes', 'Promo codes']]],
  ['Asset', [['catalog', 'Find / create item']]],
  ['Other', [['games', 'Games'], ['system', 'System']]],
];

function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(min-width: 900px)');
    const on = () => setWide(m.matches);
    on();
    m.addListener(on);
    return () => m.removeListener(on);
  }, []);
  return wide;
}

export default function Admin() {
  const [tab, setTab] = useState('users');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState({ sort: 'ASC', column: 'id', limit: '25', search: '' });
  const wide = useWide();

  async function load(t = tab) {
    const r = await fetch('/api/panel?' + new URLSearchParams({ ...filter, tab: t }));
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setError(d.error || 'Error'); return; }
    setError(''); setData({ ...d, _tab: t });
  }
  useEffect(() => { setData(null); load(tab); }, [tab]);

  let body = <p className='muted'>Loading...</p>;
  if (error) body = <p>{error}</p>;
  else if (data && data._tab === tab) {
    const p = { data, reload: () => load(tab) };
    body = tab === 'users' ? <Users {...p} filter={filter} setFilter={setFilter} wide={wide} />
      : tab === 'create' ? <CreateUser reload={p.reload} />
      : tab === 'rewards' ? <MassReward {...p} /> : tab === 'alts' ? <Alts {...p} /> : tab === 'tx' ? <Transactions {...p} />
      : tab === 'reports' ? <Reports {...p} /> : tab === 'codes' ? <Codes {...p} />
      : tab === 'catalog' ? <Catalog {...p} /> : tab === 'system' ? <System {...p} />
      : tab === 'security' ? <Security {...p} />
      : <><h1>Games</h1><Card title='Games'><p className='muted'>Nothing here yet.</p></Card></>;
  }
  const find = () => { setTab('users'); load('users'); };

  if (wide) return <div className='adm desk'>
    <style dangerouslySetInnerHTML={{ __html: css }} />
    <div className='dk-top'>
      <b>Customer Service &amp; Moderation</b>
      <input placeholder='User name or ID' value={filter.search} onChange={e => setFilter({ ...filter, search: e.target.value })} onKeyDown={e => e.key === 'Enter' && find()} />
      <button className='btn' onClick={find}>Find user</button>
      <span className='dk-who'>Hi {data ? data.me : '...'} <span className='tag' style={{ background: '#7d55c7' }}>Owner</span> | <a href='/home'>Back to site</a></span>
    </div>
    <div className='dk-wrap'>
      <div className='dk-side'>
        <h3>Customer Service</h3>
        {GROUPS.map(([g, items]) => <section key={g}><b>{g}</b>{items.map(([k, t]) => <a key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</a>)}</section>)}
      </div>
      <div className='dk-main'>{body}</div>
    </div>
  </div>;

  return <div className='adm'>
    <style dangerouslySetInnerHTML={{ __html: css }} />
    <div className='adm-top'>{TABS.map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}</div>
    <div className='adm-who'>Logged in as {data ? data.me : '...'} (Owner) · <a href='/home'>Back to site</a></div>
    <div className='adm-main'>{body}</div>
  </div>;
}
