'use client';
import Link from 'next/link';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { fmtDateTime, label } from '@/lib/format';
import type { AuditEvent, Member, Metrics } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Card, StatCard } from '@/components/ui/Card';
import { EmptyState, ErrorState, NeedOrg, NoAccess, Skeleton } from '@/components/ui/States';

export default function AdminOverview() {
  const { orgId, role, me } = useSession();
  const isAdmin = role === 'ADMIN';
  const members = useApi<Member[]>(orgId && isAdmin ? `/orgs/${orgId}/members` : null);
  const metrics = useApi<Metrics>(orgId && isAdmin ? `/orgs/${orgId}/metrics` : null);
  const audit = useApi<AuditEvent[]>(orgId && isAdmin ? `/orgs/${orgId}/audit` : null);

  if (!orgId) return <NeedOrg />;
  if (!isAdmin) return <NoAccess what="Organization administration needs the ADMIN role in the selected organization." />;
  const orgName = me?.memberships.find((m) => m.organizationId === orgId)?.organization.name ?? '';

  return (
    <>
      <PageHeader title={`${orgName} administration`} description="Members, settings and activity for this organization." />
      {(members.error || metrics.error) && <ErrorState message={members.error || metrics.error} onRetry={() => { void members.reload(); void metrics.reload(); }} />}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Members" value={members.data ? members.data.length : '…'} />
        <StatCard label="Admins" value={members.data ? members.data.filter((m) => m.role === 'ADMIN').length : '…'} />
        <StatCard label="Active vacancies" value={metrics.data ? metrics.data.activeJobs : '…'} />
        <StatCard label="Applicants" value={metrics.data ? metrics.data.totalApplications : '…'} />
      </div>
      <Card title="Recent activity" className="mt-6" action={<Link href="/admin/audit" className="text-sm text-brand hover:underline">Full audit log</Link>}>
        {audit.loading && <Skeleton lines={4} />}
        {audit.error && <ErrorState message={audit.error} onRetry={() => void audit.reload()} />}
        {audit.data && (audit.data.length === 0
          ? <EmptyState title="No activity yet" />
          : <ul className="divide-y divide-stone-200 text-sm">
              {audit.data.slice(0, 6).map((e) => <li key={e.id} className="flex justify-between gap-3 py-2"><span>{label(e.action)}</span><span className="text-stone-500">{fmtDateTime(e.createdAt)}</span></li>)}
            </ul>)}
      </Card>
    </>
  );
}
