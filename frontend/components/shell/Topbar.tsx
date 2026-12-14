'use client';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import OrgSwitcher from './OrgSwitcher';

export default function Topbar({ onMenu }: { onMenu: () => void }) {
  const { me } = useSession();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    try { await api('/auth/logout', { method: 'POST' }); window.location.href = '/'; }
    catch (e) { toast('error', errorMessage(e)); setBusy(false); }
  }
  return (
    <header className="flex items-center gap-3 border-b border-stone-200 bg-white px-4 py-2.5 sm:px-6">
      <button className="rounded-md border border-stone-300 px-2.5 py-1.5 text-sm lg:hidden" onClick={onMenu} aria-label="Open menu">Menu</button>
      <div className="mr-auto"><OrgSwitcher /></div>
      <span className="hidden text-sm text-stone-600 sm:inline">{me?.name}</span>
      <Button variant="ghost" onClick={logout} disabled={busy}>Log out</Button>
    </header>
  );
}
