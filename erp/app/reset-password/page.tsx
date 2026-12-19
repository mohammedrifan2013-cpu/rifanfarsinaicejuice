'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase';

const db = createClient();

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setMessage('');
    if (password.length < 8) { setError('Use at least 8 characters.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    const { error } = await db.auth.updateUser({ password });
    if (error) setError(error.message);
    else setMessage('Password updated. You can now sign in to RF ICE POPS ERP.');
    setBusy(false);
  }

  return <main className="login-shell"><section className="login-card">
    <div className="logo-mark">RF</div><p className="eyebrow">ACCOUNT SECURITY</p>
    <h1>Set new password</h1><p className="muted">RF ICE POPS ERP</p>
    <form onSubmit={save}>
      <label>New password<input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} /></label>
      <label>Confirm new password<input type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} /></label>
      <button disabled={busy}>{busy?'Saving…':'Update password'}</button>
      {error&&<p className="message">{error}</p>}{message&&<p className="message">{message}</p>}
      <small>Use a password you have not used elsewhere.</small>
    </form>
  </section></main>;
}
