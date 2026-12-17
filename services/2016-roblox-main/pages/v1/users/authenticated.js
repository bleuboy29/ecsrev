import jwt from 'jsonwebtoken';

export async function getServerSideProps({ req, res }) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const user = jwt.verify(req.cookies.session, process.env.JWT_SECRET);
    res.end(JSON.stringify({ id: user.id, name: user.name, displayName: user.name }));
  } catch {
    res.statusCode = 401;
    res.end(JSON.stringify({ errors: [{ code: 0, message: 'Unauthorized' }] }));
  }
  return { props: {} };
}

export default function Authenticated() {
  return null;
}
