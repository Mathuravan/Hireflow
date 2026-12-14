'use client';
import { FormEvent, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { fmtDate } from '@/lib/format';
import type { AdminOrg, Page } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { Table, Td, Th } from '@/components/ui/Table';
import { EmptyState, ErrorState, NoAccess, Skeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';

export default function OrganizationsPage() {
  const { me, refresh } = useSession();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const orgs = useApi<Page<AdminOrg>>(me?.isPlatformAdmin ? `/admin/orgs?page=${page}&pageSize=10` : null);
  const [form, setForm] = useState({ name: '', slug: '', adminEmail: '' });
  const [assign, setAssign] = useState({ orgId: '', email: '', role: 'RECRUITER' });
  const [busy, setBusy] = useState(false);

  if (me && !me.isPlatformAdmin) return <NoAccess what="This area is for platform administrators." />;

  async function createOrg(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      await api('/admin/orgs', { method: 'POST', json: { ...form, adminEmail: form.adminEmail.trim() } });
      toast('success', 'Organization created.'); setForm({ name: '', slug: '', adminEmail: '' });
      await Promise.all([orgs.reload(), refresh()]);
    } catch (err) { toast('error', errorMessage(err)); } finally { setBusy(false); }
  }
  async function assignUser(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      await api(`/admin/orgs/${assign.orgId}/members`, { method: 'POST', json: { email: assign.email.trim(), role: assign.role } });
      toast('success', 'User assigned.'); setAssign({ ...assign, email: '' });
      await Promise.all([orgs.reload(), refresh()]);
    } catch (err) { toast('error', errorMessage(err)); } finally { setBusy(false); }
  }
  const totalPages = orgs.data ? Math.max(1, Math.ceil(orgs.data.total / orgs.data.pageSize)) : 1;

  return (
    <>
      <PageHeader title="Organizations" description="Create companies and assign existing users to them. A user keeps one account and can belong to many organizations." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Create organization">
          <form onSubmit={createOrg} className="grid gap-3">
            <div><label htmlFor="n" className="label">Name</label><input id="n" required minLength={2} maxLength={100} className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><label htmlFor="s" className="label">Slug</label><input id="s" required maxLength={50} pattern="[a-z0-9]+(-[a-z0-9]+)*" title="lowercase letters, digits and hyphens" className="field" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} /></div>
            <div><label htmlFor="a" className="label">First admin (existing user's email)</label><input id="a" type="email" required className="field" value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} /></div>
            <div><Button disabled={busy}>Create organization</Button></div>
          </form>
        </Card>
        <Card title="Assign a user to an organization">
          <form onSubmit={assignUser} className="grid gap-3">
            <div><label htmlFor="ao" className="label">Organization</label>
              <select id="ao" required className="field" value={assign.orgId} onChange={(e) => setAssign({ ...assign, orgId: e.target.value })}>
                <option value="">Select…</option>{orgs.data?.items.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select></div>
            <div><label htmlFor="ae" className="label">User email</label><input id="ae" type="email" required className="field" value={assign.email} onChange={(e) => setAssign({ ...assign, email: e.target.value })} /></div>
            <div><label htmlFor="ar" className="label">Role</label>
              <select id="ar" className="field" value={assign.role} onChange={(e) => setAssign({ ...assign, role: e.target.value })}><option value="RECRUITER">Recruiter</option><option value="ADMIN">Admin</option></select></div>
            <div><Button disabled={busy}>Assign user</Button></div>
          </form>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">All organizations</h2>
      {orgs.loading && <Skeleton lines={4} />}
      {orgs.error && <ErrorState message={orgs.error} onRetry={() => void orgs.reload()} />}
      {orgs.data && (orgs.data.items.length === 0 ? <EmptyState title="No organizations yet" /> : (
        <>
          <Table>
            <thead><tr><Th>Name</Th><Th>Slug</Th><Th>Members</Th><Th>Jobs</Th><Th>Created</Th></tr></thead>
            <tbody className="divide-y divide-stone-200">
              {orgs.data.items.map((o) => <tr key={o.id}><Td className="font-medium">{o.name}</Td><Td>{o.slug}</Td><Td>{o._count.memberships}</Td><Td>{o._count.jobs}</Td><Td>{fmtDate(o.createdAt)}</Td></tr>)}
            </tbody>
          </Table>
          <nav aria-label="Pagination" className="mt-4 flex items-center gap-3">
            <Button variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span className="text-sm">Page {page} of {totalPages}</span>
            <Button variant="ghost" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
          </nav>
        </>
      ))}
    </>
  );
}
