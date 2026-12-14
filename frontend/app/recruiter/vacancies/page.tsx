'use client';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import type { OrgJob } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { Table, Td, Th } from '@/components/ui/Table';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, NeedOrg, Skeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import VacancyForm, { VacancyValues } from '@/components/recruiter/VacancyForm';

export default function Vacancies() {
  const { orgId } = useSession();
  const toast = useToast();
  const jobs = useApi<OrgJob[]>(orgId ? `/orgs/${orgId}/jobs` : null);
  const [editing, setEditing] = useState<OrgJob | null>(null);
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState<OrgJob | null>(null);

  if (!orgId) return <NeedOrg />;

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await fn(); toast('success', ok); await jobs.reload(); return true; }
    catch (e) { toast('error', errorMessage(e)); await jobs.reload(); return false; }
    finally { setBusy(false); }
  }
  async function save(v: VacancyValues): Promise<boolean> {
    const ok = editing
      ? await run(() => api(`/orgs/${orgId}/jobs/${editing.id}`, { method: 'PATCH', json: v }), 'Vacancy updated.')
      : await run(() => api(`/orgs/${orgId}/jobs`, { method: 'POST', json: v }), 'Vacancy created as a draft.');
    if (ok) setEditing(null);
    return ok;
  }
  const setStatus = (j: OrgJob, status: 'PUBLISHED' | 'DRAFT') =>
    run(() => api(`/orgs/${orgId}/jobs/${j.id}`, { method: 'PATCH', json: { status } }), status === 'PUBLISHED' ? 'Published.' : 'Unpublished.');

  return (
    <>
      <PageHeader title="Vacancies" description="Create, edit, publish and close the roles your organization is hiring for." />
      <Card title={editing ? `Editing: ${editing.title}` : 'New vacancy'}>
        <VacancyForm editing={editing} busy={busy} onSubmit={save} onCancel={() => setEditing(null)} />
      </Card>

      <h2 className="mb-3 mt-8 text-lg font-semibold">All vacancies</h2>
      {jobs.loading && <Skeleton lines={4} />}
      {jobs.error && <ErrorState message={jobs.error} onRetry={() => void jobs.reload()} />}
      {jobs.data && (jobs.data.length === 0
        ? <EmptyState title="No vacancies yet" hint="Create your first vacancy above. It starts as a draft until you publish it." />
        : <Table>
            <thead><tr><Th>Title</Th><Th>Location</Th><Th>Status</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody className="divide-y divide-stone-200">
              {jobs.data.map((j) => (
                <tr key={j.id}>
                  <Td className="font-medium">{j.title}</Td>
                  <Td>{j.location}</Td>
                  <Td><Badge value={j.status} /></Td>
                  <Td>
                    <div className="flex flex-wrap justify-end gap-2">
                      {j.status !== 'CLOSED' && <Button variant="ghost" onClick={() => setEditing(j)}>Edit</Button>}
                      {j.status === 'DRAFT' && <Button variant="ghost" disabled={busy} onClick={() => void setStatus(j, 'PUBLISHED')}>Publish</Button>}
                      {j.status === 'PUBLISHED' && <Button variant="ghost" disabled={busy} onClick={() => void setStatus(j, 'DRAFT')}>Unpublish</Button>}
                      {j.status !== 'CLOSED' && <Button variant="ghost" disabled={busy} onClick={() => setClosing(j)}>Close</Button>}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>)}

      <ConfirmDialog
        open={!!closing} title="Close this vacancy?" confirmLabel="Close vacancy"
        message={`“${closing?.title ?? ''}” will no longer accept applications. Existing applications and history are kept. This cannot be undone.`}
        onCancel={() => setClosing(null)}
        onConfirm={() => { const j = closing; setClosing(null); if (j) void run(() => api(`/orgs/${orgId}/jobs/${j.id}`, { method: 'DELETE' }), 'Vacancy closed.'); }}
      />
    </>
  );
}
