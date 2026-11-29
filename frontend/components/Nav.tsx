'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, errorMessage } from '@/lib/api';
import { useMe } from '@/lib/useMe';
import { useState } from 'react';

export default function Nav() {
  const { me, loading } = useMe();
  const router = useRouter();
  const [err, setErr] = useState('');

  async function logout() {
    try { await api('/auth/logout', { method: 'POST' }); window.location.href = '/'; }
    catch (e) { setErr(errorMessage(e)); }
  }
  return (
    <header className="border-b border-stone-300 bg-white">
      <nav aria-label="Main" className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-3">
        <Link href="/" className="mr-auto text-lg font-bold text-brand">HireFlow</Link>
        <Link href="/" className="text-sm hover:underline">Jobs</Link>
        {!loading && me && <Link href="/me/applications" className="text-sm hover:underline">My applications</Link>}
        {!loading && me && me.memberships.length > 0 && <Link href="/recruiter" className="text-sm hover:underline">Recruiter</Link>}
        {!loading && !me && <><Link href="/login" className="text-sm hover:underline">Log in</Link><Link href="/register" className="btn">Create account</Link></>}
        {me && <><span className="text-sm text-stone-600">{me.name}</span><button className="btn-ghost" onClick={logout}>Log out</button></>}
      </nav>
      {err && <p role="alert" className="bg-red-50 px-4 py-1 text-sm text-red-800">{err}</p>}
    </header>
  );
}
