'use client';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { fmtDateTime, label } from '@/lib/format';
import type { AuditEvent } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Table, Td, Th } from '@/components/ui/Table';
import { EmptyState, ErrorState, NeedOrg, NoAccess, Skeleton } from '@/components/ui/States';

export default function AuditPage() {
  const { orgId, role } = useSession();
  const audit = useApi<AuditEvent[]>(orgId && role === 'ADMIN' ? `/orgs/${orgId}/audit` : null);

  if (!orgId) return <NeedOrg />;
  if (role !== 'ADMIN') return <NoAccess what="The audit log needs the ADMIN role." />;
  return (
    <>
      <PageHeader title="Audit log" description="The latest 100 recorded actions in this organization." />
      {audit.loading && <Skeleton lines={5} />}
      {audit.error && <ErrorState message={audit.error} onRetry={() => void audit.reload()} />}
      {audit.data && (audit.data.length === 0
        ? <EmptyState title="Nothing recorded yet" />
        : <Table>
            <thead><tr><Th>When</Th><Th>Action</Th><Th>Entity</Th><Th>Details</Th></tr></thead>
            <tbody className="divide-y divide-stone-200">
              {audit.data.map((e) => (
                <tr key={e.id}>
                  <Td className="whitespace-nowrap">{fmtDateTime(e.createdAt)}</Td>
                  <Td className="font-medium">{label(e.action)}</Td>
                  <Td>{e.entityType}</Td>
                  <Td className="max-w-xs truncate text-stone-600">{e.metadata ? JSON.stringify(e.metadata) : '—'}</Td>
                </tr>
              ))}
            </tbody>
          </Table>)}
    </>
  );
}
