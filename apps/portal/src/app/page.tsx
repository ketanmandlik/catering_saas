import { colors } from '@caterly/ui-tokens';

export default function HomePage() {
  return (
    <main
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        padding: '24px',
        textAlign: 'center',
        backgroundColor: colors.background,
      }}
    >
      <div
        style={{
          width: '56px',
          height: '56px',
          backgroundColor: colors.primary,
          borderRadius: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: colors.textInverse,
          fontSize: '28px',
          fontWeight: 'bold',
          marginBottom: '16px',
        }}
      >
        C
      </div>
      <h1 style={{ fontSize: '32px', margin: '0 0 8px 0', color: colors.textPrimary }}>
        Caterly <span style={{ color: colors.primary }}>Booking</span>
      </h1>
      <p style={{ fontSize: '18px', color: colors.textSecondary, maxWidth: '480px', margin: 0 }}>
        Your Catering Business, Simplified. Visit your caterer’s personal link or scan their QR code to
        request an instant quotation.
      </p>
    </main>
  );
}
