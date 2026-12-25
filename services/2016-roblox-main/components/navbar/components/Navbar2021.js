// Навбар из Games.html. Стили лежат в styles/year2021.css (блок "Navbar 2021" в конце файла), ограничены классом .n21root.
import React, { useState } from 'react';

// === ТВОИ ССЫЛКИ ===
const LINKS = [
  { name: 'Games', href: '/games' },
  { name: 'Avatar Shop', href: '/catalog' },
  { name: 'Create', href: '/develop' },
  { name: 'Robux', href: '/robux.aspx' },
];
const SEARCH_URL = '/games?keyword=';

export default function Navbar2021() {
  const [q, setQ] = useState('');
  const go = (e) => {
    if (e) e.preventDefault();
    const v = q.trim();
    if (v) window.location.href = SEARCH_URL + encodeURIComponent(v);
  };
  return (
    <div className="n21root light-theme gotham-font">
      <ul className="nav rbx-navbar">
        {LINKS.map((l) => (
          <li key={l.name} className="cursor-pointer">
            <a className="font-header-2 nav-menu-title text-header" href={l.href}>{l.name}</a>
          </li>
        ))}
      </ul>
      <form className="rbx-navbar-search" role="search" onSubmit={go}>
        <div className="input-group">
          <input
            id="navbar-search-input"
            className="form-control input-field"
            type="text"
            placeholder="Search"
            maxLength={120}
            autoComplete="off"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <div className="input-group-btn">
            <button id="navbar-search-btn" className="input-addon-btn" type="submit" aria-label="Search">
              <span className="icon-nav-search"></span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
