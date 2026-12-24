// Vercel / Next.js API route -> положи как pages/api/asset.js
// Клиент запрашивает /api/asset?id=123456 (меши и текстуры), мы тянем файл с Roblox и отдаём с CORS.
export const config = { api: { responseLimit: false } };

export default async function handler(req, res) {
  const id = String(req.query.id || '').replace(/\D/g, '');
  if (!id) return res.status(400).end('bad id');
  try {
    const r = await fetch('https://assetdelivery.roblox.com/v1/asset/?id=' + id, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Roblox/WinInet', Accept: '*/*' },
    });
    if (!r.ok) return res.status(r.status).end('upstream ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', r.headers.get('content-type') || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, s-maxage=31536000, max-age=86400, immutable');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(200).send(buf);
  } catch (e) {
    res.status(502).end('fetch failed');
  }
}
