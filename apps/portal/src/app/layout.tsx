import type { ReactNode } from 'react';

export const metadata = {
  title: 'Caterly Booking — Find & Book Expert Caterers',
  description: 'Direct catering quotes and menu selections for your memorable events.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          backgroundColor: '#F8FAFC',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          color: '#0F172A',
        }}
      >
        {children}
      </body>
    </html>
  );
}

