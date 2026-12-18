'use client';
import { FormEvent, useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { JOB_ROLES, SKILLS } from '@/lib/catalog';
import type { Profile } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import Typeahead from '@/components/ui/Typeahead';
import TagPicker from '@/components/ui/TagPicker';

interface FormState { headline: string; phone: string; location: string; summary: string; skills: string[] }
const EMPTY: FormState = { headline: '', phone: '', location: '', summary: '', skills: [] };

export default function ProfilePage() {
  const toast = useToast();
  const profile = useApi<Profile>('/me/profile');
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile.data) {
      const p = profile.data;
      setForm({ headline: p.headline ?? '', phone: p.phone ?? '', location: p.location ?? '', summary: p.summary ?? '', skills: p.skills });
    }
  }, [profile.data]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/me/profile', { method: 'PUT', json: form });
      toast('success', 'Profile saved.');
    } catch (err) {
      toast('error', errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  const text = (k: 'phone' | 'location' | 'summary') => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <PageHeader title="Your profile" description="Recruiters can see this only for organizations you have applied to." />
      {profile.loading && <Skeleton lines={5} />}
      {profile.error && <ErrorState message={profile.error} onRetry={() => void profile.reload()} />}
      {profile.data && (
        <Card>
          <form onSubmit={save} className="grid max-w-2xl gap-5">
            <Typeahead
              id="headline" label="Headline / job role" value={form.headline} maxLength={120}
              onChange={(t) => setForm({ ...form, headline: t })}
              onSelect={(o) => setForm({ ...form, headline: o })}
              options={JOB_ROLES}
              placeholder="Start typing, for example: b"
              hint="Pick a suggestion such as Backend Developer, or type your own headline."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="phone" className="label">Phone</label><input id="phone" className="field" maxLength={30} autoComplete="tel" value={form.phone} onChange={text('phone')} /></div>
              <div><label htmlFor="location" className="label">Location</label><input id="location" className="field" maxLength={120} value={form.location} onChange={text('location')} /></div>
            </div>
            <div><label htmlFor="summary" className="label">Summary</label><textarea id="summary" rows={5} className="field" maxLength={2000} value={form.summary} onChange={text('summary')} /></div>
            <TagPicker
              id="skills" label="Skills" options={SKILLS} selected={form.skills} max={30}
              onChange={(skills) => setForm({ ...form, skills })}
              hint="Type to filter the list, then click or press Enter to add. Click × to remove."
            />
            <div><Button disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</Button></div>
          </form>
        </Card>
      )}
    </>
  );
}
