'use client';
import { FormEvent, useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import type { OrgDetail } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { ErrorState, NeedOrg, NoAccess, Skeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';

export default function SettingsPage() {
  const { orgId, role, refresh } = useSession();
  const toast = useToast();
  const org = useApi<OrgDetail>(orgId && role === 'ADMIN' ? `/orgs/${orgId}` : null);
  const [form, setForm] = useState({ name: '', slug: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (org.data) setForm({ name: org.data.name, slug: org.data.slug }); }, [org.data]);

  if (!orgId) return <NeedOrg />;
  if (role !== 'ADMIN') return <NoAccess what="Organization settings need the ADMIN role." />;

  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      await api(`/orgs/${orgId}`, { method: 'PATCH', json: form });
      toast('success', 'Organization updated.');
      await Promise.all([org.reload(), refresh()]); // refresh the name shown in the switcher
    } catch (err) { toast('error', errorMessage(err)); } finally { setBusy(false); }
  }
  return (
    <>
      <PageHeader title="Organization settings" />
      {org.loading && <Skeleton lines={3} />}
      {org.error && <ErrorState message={org.error} onRetry={() => void org.reload()} />}
      {org.data && (
        <Card>
          <form onSubmit={save} className="grid max-w-lg gap-4">
            <div><label htmlFor="o-name" className="label">Name</label><input id="o-name" required minLength={2} maxLength={100} className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><label htmlFor="o-slug" className="label">Slug</label>
              <input id="o-slug" required maxLength={50} pattern="[a-z0-9]+(-[a-z0-9]+)*" title="lowercase letters, digits and hyphens" className="field" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} aria-describedby="slug-hint" />
              <p id="slug-hint" className="mt-1 text-xs text-stone-500">Lowercase letters, digits and hyphens. Must be unique.</p></div>
            <div><Button disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button></div>
          </form>
        </Card>
      )}
    </>
  );
}
