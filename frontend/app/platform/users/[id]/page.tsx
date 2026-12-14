'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { fmtDate } from '@/lib/format';
import type { AdminUser } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import { ErrorState, NoAccess, Skeleton } from '@/components/ui/States';

export default function UserDetail() {
  const { id } = useParams<{ id: string }>();
  const { me } = useSession();
  const u = useApi<AdminUser>(me?.isPlatformAdmin && id ? `/admin/users/${id}` : null);
  if (me && !me.isPlatformAdmin) return <NoAccess what="This area is for platform administrators." />;
  return (
    <>
      <Link href="/platform/users" className="text-sm text-brand hover:underline">← All users</Link>
      {u.loading && <div className="mt-4"><Skeleton lines={4} /></div>}
      {u.error && <div className="mt-4"><ErrorState message={u.error} onRetry={() => void u.reload()} /></div>}
      {u.data && (
        <div className="mt-4">
          <PageHeader title={u.data.name} description={u.data.email} />
          <div className="grid gap-6 md:grid-cols-2">
            <Card title="Account">
              <dl className="space-y-2 text-sm">
                <div><dt className="text-stone-500">Registered</dt><dd>{fmtDate(u.data.createdAt)}</dd></div>
                <div><dt className="text-stone-500">Applications submitted</dt><dd>{u.data._count?.applications ?? 0}</dd></div>
                <div><dt className="text-stone-500">Platform admin</dt><dd>{u.data.isPlatformAdmin ? 'Yes' : 'No'}</dd></div>
              </dl>
            </Card>
            <Card title="Organization memberships">
              {u.data.memberships.length === 0
                ? <p className="text-sm text-stone-600">No memberships: this account is a candidate.</p>
                : <ul className="divide-y divide-stone-200 text-sm">{u.data.memberships.map((m) => <li key={m.organization.id} className="flex items-center justify-between py-2"><span>{m.organization.name}</span><Badge value={m.role} /></li>)}</ul>}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
