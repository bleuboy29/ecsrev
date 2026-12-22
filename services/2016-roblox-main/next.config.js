const fs = require('fs');
const path = require('path');
const configPath = path.join(__dirname, path.sep + 'config.json');
if (!fs.existsSync(configPath)) {
  throw new Error('Configuration could not be found at location: ' + configPath);
}
const config = JSON.parse(fs.readFileSync(configPath).toString('utf-8'));

// pages and endpoints that work without logging in
const GUEST_OK = [
  'api', '_next', 'img', 'js', 'registration', 'Registration', 'login', 'Login', 'newlogin',
  'mobileapi', 'MobileAPI', 'device', 'sponsoredpage', 'v2', 'Setting', 'Game',
  'users/account-info', 'my/account/json', 'my/balance',
].map(x => x + '(?:/|$)').join('|');

module.exports = {
  reactStrictMode: true,
  serverRuntimeConfig: config.serverRuntimeConfig,
  publicRuntimeConfig: config.publicRuntimeConfig,
  async redirects() {
    return [
      {
        source: '/catalog.aspx',
        destination: '/catalog',
        permanent: true,
      },
      {
        source: '/groups/:id/:name',
        destination: '/My/Groups.aspx?gid=:id',
        permanent: false,
      },
      // not logged in (no session cookie) -> registration page
      {
        source: '/',
        missing: [{ type: 'cookie', key: 'session' }],
        destination: '/registration',
        permanent: false,
      },
      {
        source: '/:path((?!' + GUEST_OK + ')[^.]*)',
        missing: [{ type: 'cookie', key: 'session' }],
        destination: '/registration',
        permanent: false,
      },
    ]
  },
  async rewrites() {
    return [
      { source: '/registration', destination: '/SignUp.html' },
      { source: '/Registration', destination: '/SignUp.html' },
      { source: '/games/:id/BrowserClient/start', destination: '/browserclient.html' },
      { source: '/games/:id/BrowserClient/start/:code', destination: '/browserclient.html' },
      { source: '/games/:id/BrowserClient2019/start', destination: '/browserclient2019.html' },
      { source: '/games/:id/BrowserClient2019/start/:code', destination: '/browserclient2019.html' },
      { source: '/Login/Negotiate.ashx', destination: '/api/login/negotiate' },
      { source: '/Login', destination: '/api/login' },
      { source: '/login/v1', destination: '/api/login/v1' },
      { source: '/MobileAPI/CheckPackage', destination: '/api/mobileapi/checkpackage' },
      { source: '/mobileapi/check-app-version', destination: '/api/mobileapi/check-app-version' },
      { source: '/mobileapi/login', destination: '/api/mobileapi/login' },
      { source: '/mobileapi/logout', destination: '/api/mobileapi/logout' },
      { source: '/users/account-info', destination: '/api/users/account-info' },
      { source: '/my/account/json', destination: '/api/my/account/json' },
      { source: '/my/balance', destination: '/api/my/balance' },
      { source: '/device/initialize', destination: '/api/device/initialize' },
      { source: '/sponsoredpage/list-json', destination: '/api/sponsoredpage/list-json' },
      { source: '/Game/PlaceLauncher.ashx', destination: '/api/game/placelauncher' },
      { source: '/Game/Join.ashx', destination: '/api/game/join' },
      { source: '/Setting/QuietGet/AndroidAppSettings', destination: '/api/settings/androidappsettings' },
      { source: '/v2/settings/application/AndroidApp', destination: '/api/v2/settings/application/AndroidApp' },
    ];
  },
  webpack: (config, { buildId, dev, isServer, defaultLoaders, webpack }) => {
    return config
  },
}
