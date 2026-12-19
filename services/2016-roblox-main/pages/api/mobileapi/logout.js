export default function handler(req, res) {
  res.setHeader('Set-Cookie', '.ROBLOSECURITY=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  res.status(200).json({ Status: 'OK' });
}
