'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { EmploymentType, Page, PublicJob } from '@/lib/types';

const PAGE_SIZE = 6;
const TYPES: { value: '' | EmploymentType; label: string }[] = [
  { value: '', label: 'Any type' }, { value: 'FULL_TIME', label: 'Full time' }, { value: 'PART_TIME', label: 'Part time' },
  { value: 'CONTRACT', label: 'Contract' }, { value: 'INTERNSHIP', label: 'Internship' },
];

interface Filters { q: string; location: string; type: '' | EmploymentType }

export default function JobBoard() {
  const router = useRouter();
  const [draft, setDraft] = useState<Filters>({ q: '', location: '', type: '' });
  const [filters, setFilters] = useState<Filters>(draft);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<PublicJob> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [applying, setApplying] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (filters.q) qs.set('q', filters.q);
    if (filters.location) qs.set('location', filters.location);
    if (filters.type) qs.set('type', filters.type);
    try { setData(await api<Page<PublicJob>>(`/jobs?${qs}`)); }
    catch (e) { setError(errorMessage(e)); setData(null); }
    finally { setLoading(false); }
  }, [filters, page]);
  useEffect(() => { void load(); }, [load]);

  function submit(e: FormEvent) { e.preventDefault(); setPage(1); setFilters(draft); }

  async function apply(job: PublicJob) {
    setApplying(job.id); setNotice(null);
    try {
      await api(`/jobs/${job.id}/applications`, { method: 'POST' });
      setNotice({ kind: 'ok', text: `Applied to “${job.title}”. Track it under My applications.` });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { router.push('/login'); return; }
      setNotice({ kind: 'err', text: errorMessage(e) });
    } finally { setApplying(null); }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <section aria-labelledby="board-h" className="mt-6">
      <h2 id="board-h" className="sr-only">Job board</h2>
      <form onSubmit={submit} className="grid gap-3 rounded-lg border border-stone-300 bg-white p-4 sm:grid-cols-4" role="search" aria-label="Filter jobs">
        <div><label htmlFor="q" className="label">Keyword</label><input id="q" className="field" value={draft.q} maxLength={100} onChange={(e) => setDraft({ ...draft, q: e.target.value })} /></div>
        <div><label htmlFor="loc" className="label">Location</label><input id="loc" className="field" value={draft.location} maxLength={100} onChange={(e) => setDraft({ ...draft, location: e.target.value })} /></div>
        <div><label htmlFor="type" className="label">Type</label>
          <select id="type" className="field" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as Filters['type'] })}>
            {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select></div>
        <div className="flex items-end"><button className="btn w-full justify-center" type="submit">Search jobs</button></div>
      </form>

      <div aria-live="polite" className="mt-4 min-h-6">
        {notice && <p role={notice.kind === 'err' ? 'alert' : 'status'} className={`rounded-md px-3 py-2 text-sm ${notice.kind === 'ok' ? 'bg-brand-soft text-brand-dark' : 'bg-red-50 text-red-800'}`}>{notice.text}</p>}
      </div>

      {loading && <p className="mt-6 text-stone-600">Loading jobs…</p>}
      {error && (
        <div role="alert" className="mt-6 rounded-md bg-red-50 p-4 text-red-800">
          <p>Could not load jobs: {error}</p>
          <button className="btn-ghost mt-2" onClick={() => void load()}>Try again</button>
        </div>
      )}
      {!loading && !error && data && data.items.length === 0 && <p className="mt-6">No jobs match these filters. Clear a filter to see more roles.</p>}

      <ul className="mt-4 grid gap-4">
        {data?.items.map((job) => (
          <li key={job.id} className="rounded-lg border border-stone-300 bg-white p-4">
            <h3 className="text-lg font-semibold"><Link href={`/jobs/${job.id}`} className="hover:underline">{job.title}</Link></h3>
            <p className="text-sm text-stone-600">{job.organization.name} · {job.location} · {job.employmentType.replace('_', ' ').toLowerCase()}</p>
            <p className="mt-2 line-clamp-2 text-sm">{job.description}</p>
            <div className="mt-3 flex gap-2">
              <button className="btn" disabled={applying === job.id} onClick={() => void apply(job)} aria-label={`Apply to ${job.title}`}>
                {applying === job.id ? 'Applying…' : 'Apply'}
              </button>
              <Link href={`/jobs/${job.id}`} className="btn-ghost">View details</Link>
            </div>
          </li>
        ))}
      </ul>

      {data && data.total > 0 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center gap-3">
          <button className="btn-ghost" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button>
          <span aria-current="page" className="text-sm">Page {page} of {totalPages} ({data.total} jobs)</span>
          <button className="btn-ghost" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </section>
  );
}
