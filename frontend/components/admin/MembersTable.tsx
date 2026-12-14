'use client';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { Member, OrgRole } from '@/lib/types';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { Table, Td, Th } from '@/components/ui/Table';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';

export default function MembersTable({ orgId, members, selfId, onChanged }: { orgId: string; members: Member[]; selfId: string; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);

  async function act(id: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(id);
    try { await fn(); toast('success', ok); } catch (e) { toast('error', errorMessage(e)); }
    finally { setBusy(null); await onChanged(); }
  }
  if (members.length === 0) return <EmptyState title="No members" />;

  return (
    <>
      <Table>
        <thead><tr><Th>Name</Th><Th>Email</Th><Th>Role</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
        <tbody className="divide-y divide-stone-200">
          {members.map((m) => (
            <tr key={m.id}>
              <Td className="font-medium">{m.user.name}{m.user.id === selfId && <span className="ml-2 text-xs text-stone-500">(you)</span>}</Td>
              <Td>{m.user.email}</Td>
              <Td>
                <label htmlFor={`role-${m.id}`} className="sr-only">Role for {m.user.name}</label>
                <select id={`role-${m.id}`} className="rounded-md border border-stone-300 bg-white px-2 py-1 text-sm" value={m.role} disabled={busy === m.id}
                  onChange={(e) => void act(m.id, () => api(`/orgs/${orgId}/members/${m.id}`, { method: 'PATCH', json: { role: e.target.value as OrgRole } }), 'Role updated.')}>
                  <option value="ADMIN">Admin</option><option value="RECRUITER">Recruiter</option>
                </select>
                <span className="ml-2 hidden sm:inline"><Badge value={m.role} /></span>
              </Td>
              <Td><div className="flex justify-end"><Button variant="ghost" disabled={busy === m.id} onClick={() => setRemoving(m)}>Remove</Button></div></Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <ConfirmDialog
        open={!!removing} title="Remove this member?" confirmLabel="Remove member"
        message={`${removing?.user.name ?? ''} will lose access to this organization. Their account and any other memberships are not affected. An organization must always keep at least one admin.`}
        onCancel={() => setRemoving(null)}
        onConfirm={() => { const m = removing; setRemoving(null); if (m) void act(m.id, () => api(`/orgs/${orgId}/members/${m.id}`, { method: 'DELETE' }), 'Member removed.'); }}
      />
    </>
  );
}
