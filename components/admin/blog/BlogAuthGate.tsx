import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { auth } from '@/services/firebase';
import { blogLocalApi, isLocalBlog } from '@/services/blogLocalApi';
import { BLOG_NAME } from '@/types/blog';

export default function BlogAuthGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null), [ready, setReady] = useState(isLocalBlog);
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (isLocalBlog || !auth) { setReady(true); return; }
    return onAuthStateChanged(auth, value => { setUser(value); setReady(true); });
  }, []);
  if (!ready) return <div className="panel-empty">Opening the {BLOG_NAME}…</div>;
  if (isLocalBlog) return <>{children}</>;
  if (user) return <><div className="blog-account-bar"><span>{import.meta.env.MODE === 'staging' ? 'Staging · ' : ''}{user.email}</span><a href="/admin">Admin dashboard</a><button className="text-button" onClick={() => { if (auth) void signOut(auth); }}>Sign out</button></div>{children}</>;
  async function login(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (!auth) throw new Error('The login service is unavailable.');
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch { setError('Could not sign in. Check your existing Lifeline admin email and password.'); }
    finally { setBusy(false); }
  }
  return <main className="blog-login"><a href="/"><img src="/logo-dark.png" alt="Lifeline Wellness Institute" width="220" /></a><p className="eyebrow">{BLOG_NAME} · Sign in</p><h1>A place for your stories.</h1><p>Sign in with your Lifeline admin account to write and publish.</p><form onSubmit={login}><label>Email<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>{error && <p role="alert">{error}</p>}<button className="button primary full" disabled={busy || !auth}>{busy ? 'Signing in…' : 'Sign in'}</button></form><a className="text-button" href="/login">Need help signing in? →</a></main>;
}

export function BlogSavedPreview({ id }: { id: string }) {
  const [html, setHtml] = useState(''), [imported, setImported] = useState(false), [error, setError] = useState('');
  useEffect(() => { let active = true; blogLocalApi.savedPreview(id).then(data => { if (active) { setHtml(data.html); setImported(data.imported === true); } }).catch(e => { if (active) setError(e.message); }); return () => { active = false; }; }, [id]);
  if (error) return <p className="panel-empty" role="alert">{error}</p>;
  if (!html) return <p className="panel-empty">Opening your draft preview…</p>;
  // An imported design runs as made (its scripts included); written articles, and any server that doesn't say, stay sealed.
  return <iframe className="blog-saved-preview" title="Saved article preview" sandbox={imported ? undefined : 'allow-popups allow-popups-to-escape-sandbox'} srcDoc={html} />;
}
