'use client';
import { FormEvent, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { OrgRole } from '@/lib/types';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

/** Adds an EXISTING account by exact email. Works for the organization admin and, via `path`, the platform admin. */
export default function AddMemberForm({ path, onAdded }: { path: string; onAdded: () => Promise<void> }) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<OrgRole>('RECRUITER');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      await api(path, { method: 'POST', json: { email: email.trim(), role } });
      toast('success', 'Member added.'); setEmail(''); await onAdded();
    } catch (err) { toast('error', errorMessage(err)); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <div className="min-w-60 flex-1"><label htmlFor="m-email" className="label">User email</label>
        <input id="m-email" type="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alex@example.com" /></div>
      <div><label htmlFor="m-role" className="label">Role</label>
        <select id="m-role" className="field" value={role} onChange={(e) => setRole(e.target.value as OrgRole)}><option value="RECRUITER">Recruiter</option><option value="ADMIN">Admin</option></select></div>
      <Button disabled={busy}>{busy ? 'Adding…' : 'Add member'}</Button>
    </form>
  );
}
