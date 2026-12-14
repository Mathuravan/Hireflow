'use client';
import Link from 'next/link';
import { ReactNode } from 'react';
import { useSession } from '@/lib/session';

export default function PublicChrome({ children }: { children: ReactNode }) {
  const { me, loading } = useSession();
  return (
    <>
      <header className="border-b border-stone-200 bg-white">
        <nav aria-label="Main" className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3">
          <Link href="/" className="mr-auto text-lg font-bold text-brand">HireFlow</Link>
          <Link href="/" className="text-sm hover:underline">Jobs</Link>
          {!loading && me && <Link href="/dashboard" className="rounded-md bg-brand px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-dark">Open dashboard</Link>}
          {!loading && !me && <>
            <Link href="/login" className="text-sm hover:underline">Log in</Link>
            <Link href="/register" className="rounded-md bg-brand px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-dark">Create account</Link>
          </>}
        </nav>
      </header>
      <main id="main" className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </>
  );
}
