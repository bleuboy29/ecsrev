// services/2016-roblox-main/pages/_middleware.js  (Next.js 12.0 / 12.1)
import { NextResponse } from 'next/server';

// pages and endpoints that work without logging in
const GUEST_OK = [
  'privacy', 'api', '_next', 'img', 'js', 'registration', 'login', 'newlogin',
  'mobileapi', 'device', 'sponsoredpage', 'v2', 'setting', 'game',
  'users/account-info', 'my/account/json', 'my/balance',
];

export function middleware(req) {
  if (req.method !== 'GET') return NextResponse.next();
  const path = req.nextUrl.pathname;
  const lower = path.toLowerCase();

  // files (images, .html, .js, .ico ...) are always allowed
  if (/\.[a-z0-9]+$/i.test(path)) return NextResponse.next();
  if (GUEST_OK.some(p => lower === '/' + p || lower.startsWith('/' + p + '/'))) return NextResponse.next();

  // same cookie that /api/panel and /api/register use
  const cookie = req.headers.get('cookie') || '';
  if (/(?:^|;\s*)session=[^;]+/.test(cookie)) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = '/registration';
  url.search = '';
  return NextResponse.redirect(url);
}
