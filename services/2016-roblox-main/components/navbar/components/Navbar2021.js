// Навбар из Games.html (Games / Avatar Shop / Create / Robux + Search).
// Разметка 1 в 1 как в оригинале, но стили свои, внутри файла.
// Не грузит ничего с rbxcdn.com и не использует iframe.
import React, { useState } from 'react';

// === ТВОИ ССЫЛКИ ===
const LINKS = [
  { name: 'Games', href: '/games' },
  { name: 'Avatar Shop', href: '/catalog' },
  { name: 'Create', href: '/develop' },
  { name: 'Robux', href: '/robux.aspx' },
];
const SEARCH_URL = '/games?keyword=';

const CSS = `
.n21-wrap{display:flex;align-items:center;height:40px;flex:1;min-width:0;background:#fff;font-family:'Source Sans Pro','Gotham SSm',Arial,sans-serif}
.n21-links{display:flex;list-style:none;margin:0 0 0 8px;padding:0;height:40px}
.n21-links li{height:40px}
.n21-links a{display:flex;align-items:center;height:40px;padding:0 14px;font-size:16px;font-weight:600;color:#393b3d!important;text-decoration:none!important;white-space:nowrap;border-radius:0!important}
.n21-links a:hover{background:#e3e3e3;color:#191919!important}
.n21-search{display:flex;align-items:center;margin:0 12px 0 16px;width:100%;max-width:340px}
.n21-search input{flex:1;min-width:0;height:28px;padding:0 10px;border:1px solid #bdbebe;border-right:0;border-radius:3px 0 0 3px;font-size:14px;color:#393b3d;background:#fff;outline:none}
.n21-search input:focus{border-color:#8f9193}
.n21-search button{width:34px;height:28px;border:1px solid #bdbebe;border-radius:0 3px 3px 0;background:#e3e3e3;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center}
.n21-search button:hover{background:#d4d4d4}
@media(max-width:760px){.n21-links a{padding:0 8px;font-size:14px}.n21-search{display:none}}
`;

export default function Navbar2021() {
  const [q, setQ] = useState('');
  const go = (e) => {
    e && e.preventDefault();
    if (q.trim()) window.location.href = SEARCH_URL + encodeURIComponent(q.trim());
  };
  return (
    <div className="n21-wrap">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <ul className="n21-links">
        {LINKS.map((l) => (
          <li key={l.name}><a href={l.href}>{l.name}</a></li>
        ))}
      </ul>
      <form className="n21-search" onSubmit={go} role="search">
        <input type="text" placeholder="Search" maxLength={120} autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" aria-label="Search">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#393b3d" strokeWidth="2"><circle cx="6.5" cy="6.5" r="4.8"/><path d="M10 10l4.5 4.5"/></svg>
        </button>
      </form>
    </div>
  );
}
