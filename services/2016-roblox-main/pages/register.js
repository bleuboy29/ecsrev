// services/2016-roblox-main/pages/register.js
import { useState } from 'react';

const box = { display: 'block', width: '100%', boxSizing: 'border-box', padding: 10, marginBottom: 10, border: '1px solid #c3c3c3', borderRadius: 3 };

export default function Register() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault();
    if (password !== confirm) return setError('Passwords do not match');
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const d = await r.json();
      if (r.ok) return window.location.assign('/');
      setError(d.error || 'Server error');
    } catch {
      setError('Server error');
    }
    setBusy(false);
  };

  return <form onSubmit={submit} style={{ maxWidth: 320, margin: '60px auto', padding: 20, background: 'white', color: '#333' }}>
    <h2>Sign Up</h2>
    <input style={box} placeholder='Username' autoComplete='username' value={username} onChange={e => setUsername(e.target.value)} />
    <input style={box} type='password' placeholder='Password (8+ characters)' autoComplete='new-password' value={password} onChange={e => setPassword(e.target.value)} />
    <input style={box} type='password' placeholder='Confirm password' autoComplete='new-password' value={confirm} onChange={e => setConfirm(e.target.value)} />
    {error && <p style={{ color: '#d32f2f' }}>{error}</p>}
    <button disabled={busy} style={{ ...box, background: '#00a2ff', color: 'white', cursor: 'pointer' }}>Sign Up</button>
  </form>;
}
