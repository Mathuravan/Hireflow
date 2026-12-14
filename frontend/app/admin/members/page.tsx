'use client';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import type { Member } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { ErrorState, NeedOrg, NoAccess, Skeleton } from '@/components/ui/States';
import MembersTable from '@/components/admin/MembersTable';
import AddMemberForm from '@/components/admin/AddMemberForm';

export default function MembersPage() {
  const { orgId, role, me } = useSession();
  const members = useApi<Member[]>(orgId && role === 'ADMIN' ? `/orgs/${orgId}/members` : null);

  if (!orgId) return <NeedOrg />;
  if (role !== 'ADMIN') return <NoAccess what="Managing members needs the ADMIN role in the selected organization." />;
  return (
    <>
      <PageHeader title="Members" description="Add people who already have a HireFlow account, change their role, or remove them from this organization." />
      <Card title="Add a member"><AddMemberForm path={`/orgs/${orgId}/members`} onAdded={members.reload} /></Card>
      <h2 className="mb-3 mt-8 text-lg font-semibold">People with access</h2>
      {members.loading && <Skeleton lines={4} />}
      {members.error && <ErrorState message={members.error} onRetry={() => void members.reload()} />}
      {members.data && me && <MembersTable orgId={orgId} members={members.data} selfId={me.id} onChanged={members.reload} />}
    </>
  );
}
