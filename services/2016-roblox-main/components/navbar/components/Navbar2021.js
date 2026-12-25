// Навбар из Games.html: разметка оригинальная, CSS взят из css.rbxcdn.com и ограничен классом .n21root.
// Не использует iframe и не подключает чужие CSS целиком.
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
@font-face{font-family:"HCo Gotham SSm";src:url(https://css.rbxcdn.com/6eafc48312528e2515d622428b6b95cc-GothamSSm-Book.woff2) format("woff2"),url(https://css.rbxcdn.com/713e0b3a604ff4e44f55f9d1c100e8b5-GothamSSm-Book.woff) format("woff");font-weight:400;font-style:normal}
@font-face{font-family:"HCo Gotham SSm";src:url(https://css.rbxcdn.com/66d562e3299ee732a53db150038c026e-GothamSSm-Medium.woff2) format("woff2"),url(https://css.rbxcdn.com/2ed7693f8cf4d79466dd604c35502f76-GothamSSm-Medium.woff) format("woff");font-weight:500;font-style:normal}

.n21root{display:flex;align-items:flex-start;flex:1;min-width:0;height:40px;background:#dee1e3;border-bottom:1px solid #c7cbce;
  font-family:"HCo Gotham SSm","Helvetica Neue",Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;box-sizing:border-box}
.n21root *,.n21root *:before,.n21root *:after{box-sizing:border-box}
.n21root ul,.n21root li{list-style:none;margin:0;padding:0}

/* пункты меню (.rbx-navbar) */
.n21root .rbx-navbar{display:flex;margin:4px 0 4px 12px;height:30px}
.n21root .rbx-navbar li{text-align:center;width:auto;flex-grow:0;border-bottom:2px solid transparent;height:30px}
.n21root .rbx-navbar li:hover{border-bottom:2px solid #393b3d}
.n21root .rbx-navbar li .nav-menu-title{display:inline-block;padding:6px 9px;user-select:none;
  font-size:16px;font-weight:500;line-height:1.4em;color:#393b3d!important;text-decoration:none!important;background:transparent!important;border-radius:0!important}

/* поиск (.rbx-navbar-search) */
.n21root .rbx-navbar-search{position:relative;margin:6px 0 0 12px;width:100%;max-width:300px;background:#f2f4f5;border-radius:8px}
.n21root .input-group{display:block;position:relative;height:28px;border:0}
.n21root .input-field{display:block;width:100%;height:28px;padding:5px 12px 5px 33px;margin:0;
  font-family:inherit;font-size:16px;font-weight:400;line-height:100%;color:#606162;
  background-color:hsla(0,0%,100%,.9);border:1px solid rgba(57,59,61,.2);border-radius:8px;box-shadow:none;outline:none;-webkit-appearance:none}
.n21root .input-field:focus{border-color:rgba(0,0,0,.3)}
.n21root .input-field::placeholder{color:#606162;font-weight:300;opacity:.5}
.n21root .input-addon-btn{position:absolute;left:0;top:0;height:28px;width:33px;padding:0;margin:0;background:transparent;border:0;border-radius:3px 0 0 3px;cursor:pointer}
.n21root .icon-nav-search{display:inline-block;vertical-align:middle;width:20px;height:20px;margin:0 6px;
  background-image:url(https://images.rbxcdn.com/5be09c7c686dbba1984fc1a2bacb772c-navigation_light.svg);
  background-repeat:no-repeat;background-size:40px auto;background-position:0 -80px}
.n21root .input-addon-btn:hover .icon-nav-search{background-position:-20px -80px}

@media(max-width:760px){.n21root .rbx-navbar-search{display:none}.n21root .rbx-navbar li .nav-menu-title{padding:6px 5px;font-size:13px}}
`;

export default function Navbar2021() {
  const [q, setQ] = useState('');
  const go = (e) => {
    if (e) e.preventDefault();
    const v = q.trim();
    if (v) window.location.href = SEARCH_URL + encodeURIComponent(v);
  };
  return (
    <div className="n21root light-theme gotham-font">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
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
