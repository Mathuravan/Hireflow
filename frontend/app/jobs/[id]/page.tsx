'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api, ApiError, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { fmtDate } from '@/lib/format';
import type { PublicJob } from '@/lib/types';
import Button from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';

export default function JobDetails() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const job = useApi<PublicJob>(id ? `/jobs/${id}` : null);
  const [applying, setApplying] = useState(false);

  async function apply() {
    setApplying(true);
    try {
      await api(`/jobs/${id}/applications`, { method: 'POST' });
      toast('success', 'Application submitted. Track it under My applications.');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { router.push('/login'); return; }
      toast('error', errorMessage(e));
    } finally { setApplying(false); }
  }

  return (
    <article>
      <Link href="/" className="text-sm text-brand hover:underline">← Back to all jobs</Link>
      {job.loading && <div className="mt-6"><Skeleton lines={5} /></div>}
      {job.error && <div className="mt-6"><ErrorState message={`This job could not be loaded: ${job.error}`} onRetry={() => void job.reload()} /></div>}
      {job.data && (
        <div className="mt-4 rounded-lg border border-stone-300 bg-white p-6">
          <h1 className="text-3xl font-bold tracking-tight">{job.data.title}</h1>
          <p className="mt-1 text-stone-600">{job.data.organization.name} · {job.data.location} · {job.data.employmentType.replace('_', ' ').toLowerCase()}</p>
          {job.data.publishedAt && <p className="mt-1 text-sm text-stone-500">Posted {fmtDate(job.data.publishedAt)}</p>}
          <div className="mt-6 whitespace-pre-line text-[15px] leading-relaxed">{job.data.description}</div>
          <div className="mt-8"><Button onClick={() => void apply()} disabled={applying}>{applying ? 'Applying…' : 'Apply for this job'}</Button></div>
        </div>
      )}
    </article>
  );
}
