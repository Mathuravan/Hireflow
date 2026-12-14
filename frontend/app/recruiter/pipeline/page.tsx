'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { label } from '@/lib/format';
import { NEXT_STAGES, STAGES, type OrgApplication, type Page, type Stage } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import Badge from '@/components/ui/Badge';
import { EmptyState, ErrorState, NeedOrg, Skeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';

export default function Pipeline() {
  const { orgId } = useSession();
  const toast = useToast();
  const apps = useApi<Page<OrgApplication>>(orgId ? `/orgs/${orgId}/applications?pageSize=50` : null);
  const [moving, setMoving] = useState<string | null>(null);

  if (!orgId) return <NeedOrg />;

  /** Sends expectedVersion so a concurrent change by a colleague produces a 409 instead of a silent overwrite. */
  async function move(a: OrgApplication, to: Stage) {
    setMoving(a.id);
    try {
      await api(`/orgs/${orgId}/applications/${a.id}/stage`, { method: 'PATCH', json: { toStage: to, expectedVersion: a.version } });
      toast('success', `${a.candidate.name} moved to ${label(to)}.`);
    } catch (e) { toast('error', errorMessage(e)); }
    finally { setMoving(null); await apps.reload(); } // always re-sync, also after a 409
  }

  const items = apps.data?.items ?? [];
  return (
    <>
      <PageHeader title="Applicant pipeline" description="Move candidates one stage at a time. Every change is recorded with who made it and when." />
      {apps.loading && <Skeleton lines={4} />}
      {apps.error && <ErrorState message={apps.error} onRetry={() => void apps.reload()} />}
      {apps.data && apps.data.total === 0 && (
        <EmptyState title="No applicants yet" hint="Publish a vacancy and candidates who apply will appear here, grouped by stage." action={<Link href="/recruiter/vacancies" className="btn">Manage vacancies</Link>} />
      )}
      {apps.data && apps.data.total > 0 && (
        <>
          {apps.data.total > items.length && <p className="mb-3 text-sm text-stone-600">Showing the latest {items.length} of {apps.data.total} applications.</p>}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            {STAGES.map((s) => {
              const col = items.filter((a) => a.stage === s);
              return (
                <section key={s} aria-label={`${label(s)} column`} className="rounded-lg bg-stone-100 p-3">
                  <h2 className="mb-3 flex items-center justify-between text-sm font-semibold"><Badge value={s} /><span className="text-stone-600">{col.length}</span></h2>
                  <ul className="space-y-2.5">
                    {col.length === 0 && <li className="rounded-md border border-dashed border-stone-300 p-3 text-center text-xs text-stone-500">No candidates</li>}
                    {col.map((a) => (
                      <li key={a.id} className="rounded-md border border-stone-200 bg-white p-3 shadow-sm">
                        <Link href={`/recruiter/candidates/${a.candidate.id}`} className="font-medium hover:underline">{a.candidate.name}</Link>
                        <p className="text-xs text-stone-600">{a.job.title}</p>
                        {NEXT_STAGES[a.stage].length > 0 && (
                          <>
                            <label htmlFor={`mv-${a.id}`} className="sr-only">Move {a.candidate.name} to another stage</label>
                            <select id={`mv-${a.id}`} className="mt-2 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-xs" value="" disabled={moving === a.id}
                              onChange={(e) => { if (e.target.value) void move(a, e.target.value as Stage); }}>
                              <option value="">Move to…</option>
                              {NEXT_STAGES[a.stage].map((n) => <option key={n} value={n}>{label(n)}</option>)}
                            </select>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
