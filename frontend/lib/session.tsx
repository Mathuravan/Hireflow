'use client';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import type { Me, OrgRole } from './types';

interface Session {
  me: Me | null;
  loading: boolean;
  refresh: () => Promise<void>;
  /** Selected organization. The server re-checks membership on every request; this is only a UI choice. */
  orgId: string;
  setOrgId: (id: string) => void;
  role: OrgRole | null;
}
const Ctx = createContext<Session | null>(null);
const KEY = 'hf_org'; // not a secret: just the last selected organization id

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [orgId, setOrgIdState] = useState('');

  const refresh = useCallback(async () => {
    try { setMe(await api<Me>('/auth/me')); } catch { setMe(null); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  // Auto-select only when unambiguous: one membership, or a previously chosen one that is still valid.
  useEffect(() => {
    if (!me) { setOrgIdState(''); return; }
    const ids = me.memberships.map((m) => m.organizationId);
    let stored = '';
    try { stored = localStorage.getItem(KEY) ?? ''; } catch { /* storage unavailable */ }
    setOrgIdState((prev) => {
      const pick = prev || stored;
      if (pick && ids.includes(pick)) return pick;
      return ids.length === 1 ? ids[0] : '';
    });
  }, [me]);

  const setOrgId = useCallback((id: string) => {
    setOrgIdState(id);
    try { localStorage.setItem(KEY, id); } catch { /* ignore */ }
  }, []);

  const role = useMemo(() => me?.memberships.find((m) => m.organizationId === orgId)?.role ?? null, [me, orgId]);
  const value = useMemo(() => ({ me, loading, refresh, orgId, setOrgId, role }), [me, loading, refresh, orgId, setOrgId, role]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): Session {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession must be used inside SessionProvider');
  return v;
}
