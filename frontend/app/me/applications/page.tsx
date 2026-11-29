'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { MyApplication, Page } from '@/lib/types';

export default function MyApplications() {
  const router = useRouter();
  const [data, setData] = useState<Page<MyApplication> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setData(await api<Page<MyApplication>>('/me/applications?pageSize=50')); }
    catch (e) { if (e instanceof ApiError && e.status === 401) router.push('/login'); else setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, [router]);
  useEffect(() => { void load(); }, [load]);

  return (
    <>
      <h1 className="text-3xl font-bold">My applications</h1>
      {loading && <p className="mt-4">Loading…</p>}
      {error && <p role="alert" className="mt-4 text-red-800">{error} <button className="btn-ghost ml-2" onClick={() => void load()}>Retry</button></p>}
      {data && data.items.length === 0 && <p className="mt-4">You have not applied yet. Browse open roles on the Jobs page.</p>}
      <ul className="mt-4 grid gap-4">
        {data?.items.map((a) => (
          <li key={a.id} className="rounded-lg border border-stone-300 bg-white p-4">
            <h2 className="text-lg font-semibold">{a.job.title}</h2>
            <p className="text-sm text-stone-600">{a.job.organization.name} · {a.job.location}</p>
            <p className="mt-2 text-sm">Status: <strong>{a.stage.toLowerCase()}</strong></p>
            <ol className="mt-2 list-decimal pl-5 text-sm text-stone-600">
              {a.history.map((h, i) => <li key={i}>{h.toStage.toLowerCase()} on {new Date(h.createdAt).toLocaleDateString()}</li>)}
            </ol>
          </li>
        ))}
      </ul>
    </>
  );
}
