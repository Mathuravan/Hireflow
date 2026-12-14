'use client';
import { useSession } from '@/lib/session';

export default function OrgSwitcher() {
  const { me, orgId, setOrgId } = useSession();
  if (!me || me.memberships.length === 0) return null;
  if (me.memberships.length === 1) {
    return <p className="text-sm"><span className="text-stone-500">Organization: </span><strong>{me.memberships[0].organization.name}</strong></p>;
  }
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="org-switch" className="text-sm text-stone-500">Organization</label>
      <select id="org-switch" className="rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm" value={orgId} onChange={(e) => setOrgId(e.target.value)}>
        {!orgId && <option value="">Select an organization…</option>}
        {me.memberships.map((m) => <option key={m.organizationId} value={m.organizationId}>{m.organization.name}</option>)}
      </select>
    </div>
  );
}
