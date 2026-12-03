import Link from 'next/link';
import type { ReactNode } from 'react';
import './portal.css';

export const metadata = {
  title: 'Caterly Booking — Discover Caterers & Request Quotations',
  description: 'Explore verified caterers, browse menus, and send instant event inquiries on Caterly Booking.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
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
            <span className="portal-topbar-note">Your Catering Business, Simplified.</span>
          </div>
        </header>
        {children}
        <footer className="portal-footer">
          Powered by <strong>Caterly Booking</strong> · Direct caterer inquiries with zero middlemen.
        </footer>
      </body>
    </html>
  );
}
