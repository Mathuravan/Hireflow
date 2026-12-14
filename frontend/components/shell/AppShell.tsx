'use client';
import { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from '@/lib/session';
import { Skeleton } from '@/components/ui/States';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

/** Signed-in frame. Redirecting here is a convenience only: the API enforces authentication and authorization. */
export default function AppShell({ children }: { children: ReactNode }) {
  const { me, loading } = useSession();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => { if (!loading && !me) router.replace('/login'); }, [loading, me, router]);
  useEffect(() => { setOpen(false); }, [path]);

  if (loading || !me) return <div className="mx-auto max-w-xl p-10"><Skeleton lines={4} /></div>;
  return (
    <div className="flex min-h-screen">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setOpen(true)} />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
