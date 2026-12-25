import { useEffect, useState } from "react";

// Настоящий навбар из Games.html (Roblox, light-theme): та же разметка и те же CSS с rbxcdn.
// Показывается в iframe, чтобы чужой CSS не ломал остальной сайт. Ссылки ведут на ваши страницы.
const CSS = [
  'https://css.rbxcdn.com/161bef34a8c5c06d39f1c88851b9684ce6498efde1a0e28d2f8709ed29665db2.css',
  'https://static.rbxcdn.com/css/leanbase___3678d89e5ec3f4d8c65d863691f31de2_m.css/fetch',
  'https://static.rbxcdn.com/css/page___573cc6f464413d2a9d97fd3fb365c4f7_m.css/fetch',
  'https://css.rbxcdn.com/af4a705d9238d48149768cbd4724797649ca06ff6dbf0b05feab30c7825997be.css',
];

// ===== ВАШИ ССЫЛКИ =====
const LINKS = [
  ['Games', '/games'],
  ['Avatar Shop', '/catalog'],
  ['Create', '/develop'],
  ['Robux', '/robux.aspx'],
];
const SEARCH_URL = '/games?keyword=';
const LOGO = '/img/roblox_logo.svg';
const HOME = '/home';

const buildHtml = (origin) => `<!DOCTYPE html><html><head><meta charset="utf-8">
<base href="${origin}/" target="_top">
${CSS.map(h => `<link rel="stylesheet" href="${h}">`).join('\n')}
<style>
  html, body { margin: 0; padding: 0; background: transparent !important; overflow: hidden; height: 40px; }
  #header { position: absolute !important; top: 0; left: 0; right: 0; }
  .navbar-brand img { height: 28px; margin-top: 6px; display: block; }
</style></head>
<body id="rbx-body" class="rbx-body light-theme gotham-font">
<div id="wrap" class="wrap">
<div id="header" class="navbar-fixed-top rbx-header light-theme gotham-font" role="navigation">
  <div class="container-fluid">
    <div class="rbx-navbar-header">
      <div class="navbar-header">
        <a class="navbar-brand" href="${HOME}"><img src="${LOGO}" alt="logo"></a>
      </div>
    </div>
    <ul class="nav rbx-navbar hidden-xs hidden-sm col-md-5 col-lg-4">
      ${LINKS.map(([t, u]) => `<li class="cursor-pointer"><a class="font-header-2 nav-menu-title text-header" href="${u}">${t}</a></li>`).join('')}
    </ul>
    <div id="navbar-universal-search" class="navbar-left rbx-navbar-search col-xs-5 col-sm-6 col-md-2 col-lg-3" role="search">
      <div class="input-group">
        <input id="navbar-search-input" class="form-control input-field" type="text" placeholder="Search" maxlength="120" autocomplete="off">
        <div class="input-group-btn">
          <button id="navbar-search-btn" class="input-addon-btn" type="button"><span class="icon-nav-search"></span></button>
        </div>
      </div>
    </div>
  </div>
</div>
</div>
<script>
  (function () {
    var input = document.getElementById('navbar-search-input');
    function go() { var q = input.value.trim(); if (q) top.location.href = '${origin}${SEARCH_URL}' + encodeURIComponent(q); }
    document.getElementById('navbar-search-btn').addEventListener('click', go);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  })();
<\/script>
</body></html>`;

const RobloxHeaderFrame = () => {
  const [origin, setOrigin] = useState('');
  useEffect(() => { setOrigin(window.location.origin); }, []);
  if (!origin) return <div style={{ height: '40px' }} />;
  return <iframe
    title='navigation'
    srcDoc={buildHtml(origin)}
    scrolling='no'
    style={{ width: '100%', height: '40px', border: 0, display: 'block', background: 'transparent' }}
  />;
};

export default RobloxHeaderFrame;
