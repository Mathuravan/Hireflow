import './globals.css';
import type { Metadata } from 'next';
import { SessionProvider } from '@/lib/session';
import { ToastProvider } from '@/components/ui/Toast';
import AppFrame from '@/components/shell/AppFrame';

export const metadata: Metadata = { title: 'HireFlow', description: 'Hiring with an audit trail' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:bg-white focus:p-2">Skip to content</a>
        <SessionProvider>
          <ToastProvider>
            <AppFrame>{children}</AppFrame>
          </ToastProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
