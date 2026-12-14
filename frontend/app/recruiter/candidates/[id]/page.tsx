'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { fmtDateTime } from '@/lib/format';
import type { CandidateDetail } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import { ErrorState, NeedOrg, Skeleton } from '@/components/ui/States';

export default function CandidatePage() {
  const { id } = useParams<{ id: string }>();
  const { orgId } = useSession();
  const c = useApi<CandidateDetail>(orgId && id ? `/orgs/${orgId}/candidates/${id}` : null);

  if (!orgId) return <NeedOrg />;
  const p = c.data?.user.profile;
  return (
    <>
      <Link href="/recruiter/pipeline" className="text-sm text-brand hover:underline">← Back to pipeline</Link>
      {c.loading && <div className="mt-4"><Skeleton lines={5} /></div>}
      {c.error && <div className="mt-4"><ErrorState message={c.error} onRetry={() => void c.reload()} /></div>}
      {c.data && (
        <div className="mt-4">
          <PageHeader title={c.data.user.name} description={p?.headline ?? c.data.user.email} />
          <div className="grid gap-6 lg:grid-cols-3">
            <Card title="Profile" className="lg:col-span-1">
              <dl className="space-y-2 text-sm">
                <div><dt className="text-stone-500">Email</dt><dd>{c.data.user.email}</dd></div>
                {p?.phone && <div><dt className="text-stone-500">Phone</dt><dd>{p.phone}</dd></div>}
                {p?.location && <div><dt className="text-stone-500">Location</dt><dd>{p.location}</dd></div>}
                {p?.summary && <div><dt className="text-stone-500">Summary</dt><dd className="whitespace-pre-line">{p.summary}</dd></div>}
                {p && p.skills.length > 0 && <div><dt className="text-stone-500">Skills</dt><dd className="mt-1 flex flex-wrap gap-1.5">{p.skills.map((s) => <span key={s} className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs">{s}</span>)}</dd></div>}
                {!p && <p className="text-stone-500">This candidate has not filled in a profile yet.</p>}
              </dl>
            </Card>
            <div className="space-y-4 lg:col-span-2">
              {c.data.applications.map((a) => (
                <Card key={a.id} title={a.job.title} action={<Badge value={a.stage} />}>
                  <h3 className="mb-2 text-sm font-semibold text-stone-700">Stage history</h3>
                  <ol className="space-y-1.5 text-sm">
                    {a.history.map((h, i) => (
                      <li key={i}>{h.fromStage ? <>{h.fromStage.toLowerCase()} → <strong>{h.toStage.toLowerCase()}</strong></> : <>applied (<strong>{h.toStage.toLowerCase()}</strong>)</>} <span className="text-stone-500">· {fmtDateTime(h.createdAt)}</span></li>
                    ))}
                  </ol>
                </Card>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
