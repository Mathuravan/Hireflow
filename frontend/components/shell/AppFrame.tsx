'use client';
import { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import AppShell from './AppShell';
import PublicChrome from './PublicChrome';

const APP_PREFIXES = ['/dashboard', '/me', '/profile', '/recruiter', '/admin', '/platform'];

/** Chooses the signed-in shell or the public chrome by URL, so existing routes keep their paths. */
export default function AppFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const isApp = APP_PREFIXES.some((p) => path === p || path.startsWith(p + '/'));
  return isApp ? <AppShell>{children}</AppShell> : <PublicChrome>{children}</PublicChrome>;
}
