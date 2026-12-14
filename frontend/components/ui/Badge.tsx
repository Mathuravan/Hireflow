import { label } from '@/lib/format';

const TONES: Record<string, string> = {
  SUBMITTED: 'bg-stone-200 text-stone-800', SCREENING: 'bg-sky-100 text-sky-800', INTERVIEW: 'bg-violet-100 text-violet-800',
  OFFER: 'bg-emerald-100 text-emerald-800', REJECTED: 'bg-red-100 text-red-800',
  DRAFT: 'bg-amber-100 text-amber-800', PUBLISHED: 'bg-emerald-100 text-emerald-800', CLOSED: 'bg-stone-200 text-stone-700',
  ADMIN: 'bg-brand-soft text-brand-dark', RECRUITER: 'bg-sky-100 text-sky-800',
};

export default function Badge({ value }: { value: string }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[value] ?? 'bg-stone-200 text-stone-800'}`}>{label(value)}</span>;
}
