'use client';
import { FormEvent, useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import type { Profile } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';

export default function ProfilePage() {
  const toast = useToast();
  const profile = useApi<Profile>('/me/profile');
  const [form, setForm] = useState({ headline: '', phone: '', location: '', summary: '', skills: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile.data) {
      const p = profile.data;
      setForm({ headline: p.headline ?? '', phone: p.phone ?? '', location: p.location ?? '', summary: p.summary ?? '', skills: p.skills.join(', ') });
    }
  }, [profile.data]);

  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      await api('/me/profile', {
        method: 'PUT',
        json: { ...form, skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean) },
      });
      toast('success', 'Profile saved.');
    } catch (err) { toast('error', errorMessage(err)); } finally { setBusy(false); }
  }
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <PageHeader title="Your profile" description="Recruiters can see this only for organizations you have applied to." />
      {profile.loading && <Skeleton lines={5} />}
      {profile.error && <ErrorState message={profile.error} onRetry={() => void profile.reload()} />}
      {profile.data && (
        <Card>
          <form onSubmit={save} className="grid max-w-2xl gap-4">
            <div><label htmlFor="headline" className="label">Headline</label><input id="headline" className="field" maxLength={120} value={form.headline} onChange={set('headline')} placeholder="e.g. Backend engineer, 4 years" /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="phone" className="label">Phone</label><input id="phone" className="field" maxLength={30} autoComplete="tel" value={form.phone} onChange={set('phone')} /></div>
              <div><label htmlFor="location" className="label">Location</label><input id="location" className="field" maxLength={120} value={form.location} onChange={set('location')} /></div>
            </div>
            <div><label htmlFor="summary" className="label">Summary</label><textarea id="summary" rows={5} className="field" maxLength={2000} value={form.summary} onChange={set('summary')} /></div>
            <div><label htmlFor="skills" className="label">Skills (comma separated)</label><input id="skills" className="field" value={form.skills} onChange={set('skills')} placeholder="TypeScript, SQL, Docker" /></div>
            <div><Button disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</Button></div>
          </form>
        </Card>
      )}
    </>
  );
}
