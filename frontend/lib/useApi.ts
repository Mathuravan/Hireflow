'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';

/**
 * GET helper. Pass null to skip. The path should include the organization id, so switching organization
 * clears the old data immediately and a late response from the previous organization is discarded.
 */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    if (!path) { setData(null); setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const d = await api<T>(path);
      if (mine === seq.current) setData(d);
    } catch (e) {
      if (mine === seq.current) { setError(errorMessage(e)); setData(null); }
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => { setData(null); void load(); }, [load]);
  return { data, error, loading, reload: load };
}
