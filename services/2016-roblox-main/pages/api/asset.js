// Next.js API route (pages/api/asset.js): /api/asset?id=123 (downloads images, decals, meshes from Roblox)
// Needs env variable ROBLOX_API_KEY (scope: legacy-asset:manage)
export const config = { api: { responseLimit: false } };

export default async function handler(req, res) {
  const id = String(req.query.id || '');
  const key = process.env.ROBLOX_API_KEY;
  if (!/^\d{1,20}$/.test(id)) return res.status(400).send('bad id');
  if (!key) return res.status(500).send('ROBLOX_API_KEY is not set');
  const info = async (i) => {
    const r = await fetch('https://apis.roblox.com/asset-delivery-api/v1/assetId/' + i, { headers: { 'x-api-key': key } });
    if (!r.ok) throw Object.assign(new Error('roblox ' + r.status), { status: r.status });
    const j = await r.json();
    if (!j.location) throw Object.assign(new Error('no location'), { status: 404 });
    const f = await fetch(j.location);
    if (!f.ok) throw Object.assign(new Error('cdn ' + f.status), { status: f.status });
    return Buffer.from(await f.arrayBuffer());
  };
  try {
    let body = await info(id);
    // A Decal asset is a small XML file that points to the real image
    const head = body.subarray(0, 8).toString('latin1');
    if (head.startsWith('<roblox') && body.length < 100000) {
      const m = /<url>[^<]*?(?:\?id=|rbxassetid:\/\/)(\d+)/i.exec(body.toString('utf8'));
      if (m) body = await info(m[1]);
    }
    const type = body[0] === 0x89 && body[1] === 0x50 ? 'image/png'
      : body[0] === 0xff && body[1] === 0xd8 ? 'image/jpeg' : 'application/octet-stream';
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(200).send(body);
  } catch (e) {
    res.status(e.status || 502).send(e.message);
  }
}
