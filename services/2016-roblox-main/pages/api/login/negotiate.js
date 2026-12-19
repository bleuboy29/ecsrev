export default function handler(req, res) {
  const nonce = Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
  res.setHeader('Content-Type', 'text/xml');
  res.status(200).send(`<Value Type="System.String">${nonce}</Value>`);
}
