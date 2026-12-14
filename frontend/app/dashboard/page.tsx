'use client';
import Link from 'next/link';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { fmtDate } from '@/lib/format';
import type { MyApplication, Page } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Card, StatCard } from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';

export default function Dashboard() {
  const { me } = useSession();
  const apps = useApi<Page<MyApplication>>('/me/applications?pageSize=50');
  const items = apps.data?.items ?? [];
  const count = (...s: string[]) => items.filter((a) => s.includes(a.stage)).length;

  return (
    <>
      <PageHeader title={`Welcome, ${me?.name ?? ''}`} description="Your applications at a glance." />
      {apps.error && <ErrorState message={apps.error} onRetry={() => void apps.reload()} />}
      {apps.loading && <Skeleton lines={4} />}
      {apps.data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Total applications" value={apps.data.total} />
            <StatCard label="Under review" value={count('SUBMITTED', 'SCREENING')} />
            <StatCard label="Interviews" value={count('INTERVIEW')} />
            <StatCard label="Offers / rejected" value={`${count('OFFER')} / ${count('REJECTED')}`} />
          </div>
          <Card title="Recent applications" className="mt-6" action={<Link href="/me/applications" className="text-sm text-brand hover:underline">See all</Link>}>
            {items.length === 0
              ? <EmptyState title="No applications yet" hint="Browse open roles and apply in one click." action={<Link href="/" className="btn">Browse jobs</Link>} />
              : <ul className="divide-y divide-stone-200">
                  {items.slice(0, 5).map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span><strong>{a.job.title}</strong> <span className="text-sm text-stone-600">· {a.job.organization.name} · applied {fmtDate(a.createdAt)}</span></span>
                      <Badge value={a.stage} />
                    </li>
                  ))}
                </ul>}
          </Card>
        </>
      )}
      {me && (me.memberships.length > 0 || me.isPlatformAdmin) && (
        <Card title="Your workspaces" className="mt-6">
          <div className="flex flex-wrap gap-2">
            {me.memberships.length > 0 && <Link href="/recruiter" className="btn-ghost">Recruiter workspace</Link>}
            {me.isPlatformAdmin && <Link href="/platform" className="btn-ghost">Platform admin</Link>}
          </div>
        </Card>
      )}
    </>
  );
}
