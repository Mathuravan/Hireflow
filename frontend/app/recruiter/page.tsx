'use client';
import Link from 'next/link';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { fmtDate } from '@/lib/format';
import { STAGES, type Metrics, type OrgApplication, type Page } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Card, StatCard } from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import { EmptyState, ErrorState, NeedOrg, NoAccess, Skeleton } from '@/components/ui/States';

export default function RecruiterOverview() {
  const { me, orgId } = useSession();
  const metrics = useApi<Metrics>(orgId ? `/orgs/${orgId}/metrics` : null);
  const recent = useApi<Page<OrgApplication>>(orgId ? `/orgs/${orgId}/applications?pageSize=5` : null);

  if (me && me.memberships.length === 0) return <NoAccess what="Your account is not a member of any organization." />;
  if (!orgId) return <NeedOrg />;

  const m = metrics.data;
  const orgName = me?.memberships.find((x) => x.organizationId === orgId)?.organization.name ?? '';
  return (
    <>
      <PageHeader title={orgName ? `${orgName}: recruiting overview` : 'Recruiting overview'} description="Where your hiring pipeline stands right now." />
      {metrics.error && <ErrorState message={metrics.error} onRetry={() => void metrics.reload()} />}
      {metrics.loading && <Skeleton lines={3} />}
      {m && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Active vacancies" value={m.activeJobs} />
            <StatCard label="Total applicants" value={m.totalApplications} />
            <StatCard label="In interview" value={m.applicationsByStage.INTERVIEW} />
            <StatCard label="Offers" value={m.applicationsByStage.OFFER} />
          </div>
          <Card title="Applications by stage" className="mt-6">
            <ul className="space-y-2.5">
              {STAGES.map((s) => {
                const n = m.applicationsByStage[s];
                const pct = m.totalApplications ? Math.round((n / m.totalApplications) * 100) : 0;
                return (
                  <li key={s} className="flex items-center gap-3">
                    <span className="w-28"><Badge value={s} /></span>
                    <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-stone-100"><span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} /></span>
                    <span className="w-10 text-right text-sm tabular-nums">{n}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </>
      )}
      <Card title="Latest applicants" className="mt-6" action={<Link href="/recruiter/pipeline" className="text-sm text-brand hover:underline">Open pipeline</Link>}>
        {recent.loading && <Skeleton lines={3} />}
        {recent.error && <ErrorState message={recent.error} onRetry={() => void recent.reload()} />}
        {recent.data && (recent.data.items.length === 0
          ? <EmptyState title="No applications yet" hint="Publish a vacancy and applicants will appear here." action={<Link href="/recruiter/vacancies" className="btn">Manage vacancies</Link>} />
          : <ul className="divide-y divide-stone-200">
              {recent.data.items.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span><Link href={`/recruiter/candidates/${a.candidate.id}`} className="font-semibold hover:underline">{a.candidate.name}</Link> <span className="text-sm text-stone-600">for {a.job.title} · {fmtDate(a.createdAt)}</span></span>
                  <Badge value={a.stage} />
                </li>
              ))}
            </ul>)}
      </Card>
    </>
  );
}
