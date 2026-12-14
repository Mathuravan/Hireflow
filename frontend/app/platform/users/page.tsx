'use client';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import type { AdminUser, Page } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { Table, Td, Th } from '@/components/ui/Table';
import { EmptyState, ErrorState, NoAccess, Skeleton } from '@/components/ui/States';

export default function UsersPage() {
  const { me } = useSession();
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ page: String(page), pageSize: '15', ...(q && { q }) });
  const users = useApi<Page<AdminUser>>(me?.isPlatformAdmin ? `/admin/users?${qs}` : null);

  if (me && !me.isPlatformAdmin) return <NoAccess what="This area is for platform administrators." />;
  const submit = (e: FormEvent) => { e.preventDefault(); setPage(1); setQ(draft.trim()); };
  const totalPages = users.data ? Math.max(1, Math.ceil(users.data.total / users.data.pageSize)) : 1;

  return (
    <>
      <PageHeader title="Users" description="Search every registered account by name or email." />
      <form onSubmit={submit} role="search" className="mb-4 flex gap-2">
        <label htmlFor="uq" className="sr-only">Search users</label>
        <input id="uq" className="field max-w-md" placeholder="Search by name or email" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <Button>Search</Button>
      </form>
      {users.loading && <Skeleton lines={5} />}
      {users.error && <ErrorState message={users.error} onRetry={() => void users.reload()} />}
      {users.data && (users.data.items.length === 0 ? <EmptyState title="No users match" /> : (
        <>
          <Table>
            <thead><tr><Th>Name</Th><Th>Email</Th><Th>Organizations</Th></tr></thead>
            <tbody className="divide-y divide-stone-200">
              {users.data.items.map((u) => (
                <tr key={u.id}>
                  <Td className="font-medium"><Link href={`/platform/users/${u.id}`} className="hover:underline">{u.name}</Link>{u.isPlatformAdmin && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">platform admin</span>}</Td>
                  <Td>{u.email}</Td>
                  <Td>{u.memberships.length === 0 ? <span className="text-stone-500">candidate</span> : <span className="flex flex-wrap gap-1.5">{u.memberships.map((m) => <span key={m.organization.id} className="inline-flex items-center gap-1">{m.organization.name} <Badge value={m.role} /></span>)}</span>}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <nav aria-label="Pagination" className="mt-4 flex items-center gap-3">
            <Button variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span className="text-sm">Page {page} of {totalPages} ({users.data.total} users)</span>
            <Button variant="ghost" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
          </nav>
        </>
      ))}
    </>
  );
}
