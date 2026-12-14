import { ReactNode } from 'react';

export function Table({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white"><table className="min-w-full divide-y divide-stone-200 text-sm">{children}</table></div>;
}
export const Th = ({ children }: { children?: ReactNode }) => <th scope="col" className="bg-stone-50 px-4 py-2.5 text-left font-semibold text-stone-700">{children}</th>;
export const Td = ({ children, className = '' }: { children?: ReactNode; className?: string }) => <td className={`px-4 py-2.5 align-middle ${className}`}>{children}</td>;
