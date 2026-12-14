import { ReactNode } from 'react';
import Button from './Button';

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {Array.from({ length: lines }, (_, i) => <div key={i} className="h-4 animate-pulse rounded bg-stone-200" style={{ width: `${90 - i * 12}%` }} />)}
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-stone-300 bg-white px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {hint && <p className="mx-auto mt-1 max-w-sm text-sm text-stone-600">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
      <p>{message}</p>
      {onRetry && <Button variant="ghost" className="mt-3" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

/** Shown on org-scoped pages until an organization is selected. */
export function NeedOrg() {
  return <EmptyState title="Choose an organization" hint="Pick one from the switcher at the top of the page to see its data." />;
}

export function NoAccess({ what }: { what: string }) {
  return <EmptyState title="You don't have access" hint={`${what} The server enforces this too; this message is only a courtesy.`} />;
}
