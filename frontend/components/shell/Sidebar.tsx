'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from '@/lib/session';

interface Item { href: string; label: string }
interface Group { title: string; items: Item[] }

function useGroups(): Group[] {
  const { me, role } = useSession();
  const groups: Group[] = [{ title: 'My account', items: [
    { href: '/dashboard', label: 'Dashboard' }, { href: '/me/applications', label: 'My applications' }, { href: '/profile', label: 'Profile' },
  ] }];
  if (me && me.memberships.length > 0) {
    groups.push({ title: 'Recruiting', items: [
      { href: '/recruiter', label: 'Overview' }, { href: '/recruiter/vacancies', label: 'Vacancies' }, { href: '/recruiter/pipeline', label: 'Pipeline' },
    ] });
  }
  if (role === 'ADMIN') {
    groups.push({ title: 'Organization admin', items: [
      { href: '/admin', label: 'Overview' }, { href: '/admin/members', label: 'Members' },
      { href: '/admin/settings', label: 'Settings' }, { href: '/admin/audit', label: 'Audit log' },
    ] });
  }
  if (me?.isPlatformAdmin) {
    groups.push({ title: 'Platform', items: [
      { href: '/platform', label: 'Overview' }, { href: '/platform/organizations', label: 'Organizations' }, { href: '/platform/users', label: 'Users' },
    ] });
  }
  return groups;
}

export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const path = usePathname();
  const groups = useGroups();
  const isActive = (href: string) => path === href || (href.split('/').length > 2 && path.startsWith(href + '/'));
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={onClose} aria-hidden="true" />}
      <aside aria-label="Sidebar" className={`fixed inset-y-0 left-0 z-40 w-64 transform overflow-y-auto border-r border-stone-200 bg-white p-4 transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <Link href="/" className="mb-6 block text-xl font-bold text-brand">HireFlow</Link>
        <nav aria-label="Main" className="space-y-6">
          {groups.map((g) => (
            <div key={g.title}>
              <p className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-stone-500">{g.title}</p>
              <ul className="space-y-0.5">
                {g.items.map((i) => (
                  <li key={i.href}>
                    <Link href={i.href} aria-current={isActive(i.href) ? 'page' : undefined}
                      className={`block rounded-md px-2 py-1.5 text-sm ${isActive(i.href) ? 'bg-brand-soft font-semibold text-brand-dark' : 'text-stone-700 hover:bg-stone-100'}`}>
                      {i.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <Link href="/" className="block px-2 text-sm text-stone-600 hover:underline">← Public job board</Link>
        </nav>
      </aside>
    </>
  );
}
