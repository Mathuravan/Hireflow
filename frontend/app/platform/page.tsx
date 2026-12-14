'use client';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { fmtDateTime, label } from '@/lib/format';
import type { AdminOverview } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Card, StatCard } from '@/components/ui/Card';
import { EmptyState, ErrorState, NoAccess, Skeleton } from '@/components/ui/States';

export default function PlatformOverview() {
  const { me } = useSession();
  const o = useApi<AdminOverview>(me?.isPlatformAdmin ? '/admin/overview' : null);
  if (me && !me.isPlatformAdmin) return <NoAccess what="This area is for platform administrators." />;
  return (
    <>
      <PageHeader title="Platform overview" description="Totals across every organization." />
      {o.loading && <Skeleton lines={4} />}
      {o.error && <ErrorState message={o.error} onRetry={() => void o.reload()} />}
      {o.data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatCard label="Organizations" value={o.data.organizations} />
            <StatCard label="Users" value={o.data.users} />
            <StatCard label="Recruiters" value={o.data.recruiters} hint="Users with a recruiter role somewhere" />
            <StatCard label="Org admins" value={o.data.orgAdmins} />
            <StatCard label="Candidates" value={o.data.candidates} hint="Users with no organization" />
          </div>
          <Card title="Recent activity (all organizations)" className="mt-6">
            {o.data.recentActivity.length === 0 ? <EmptyState title="No activity yet" /> : (
              <ul className="divide-y divide-stone-200 text-sm">
                {o.data.recentActivity.map((e) => (
                  <li key={e.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span><strong>{label(e.action)}</strong> <span className="text-stone-600">· {e.organizationName ?? 'no organization'}</span></span>
                    <span className="text-stone-500">{fmtDateTime(e.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </>
  );
}
