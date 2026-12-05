import '@caterly/ui-tokens/src/theme.css';
import Link from 'next/link';
import type { ReactNode } from 'react';
import './portal.css';

export const metadata = {
  title: 'Caterly Booking — Discover Caterers & Request Quotations',
  description: 'Browse published caterers, view their menus and request an event quotation.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="portal-skip" href="#content">Skip to content</a>
        <header className="portal-topbar">
          <div className="portal-topbar-inner">
            <Link className="portal-brand" href="/">
              <span className="portal-brand-mark" aria-hidden="true">
                C
              </span>
              <span>
                Caterly <span className="portal-brand-sub">Booking</span>
              </span>
            </Link>
          </div>
        </header>
        {children}
        <footer className="portal-footer">
          Powered by <strong>Caterly Booking</strong>
        </footer>
      </body>
    </html>
  );
}
