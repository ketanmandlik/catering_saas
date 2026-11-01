import { colors } from '@caterly/ui-tokens';

interface CatererProfilePageProps {
  params: {
    slug: string;
  };
}

export default function CatererProfilePage({ params }: CatererProfilePageProps) {
  const { slug } = params;

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '24px', backgroundColor: colors.background }}>
      <header
        style={{
          backgroundColor: colors.surface,
          borderRadius: '14px',
          border: `1px solid ${colors.border}`,
          padding: '32px',
          marginBottom: '24px',
        }}
      >
        <span
          style={{
            backgroundColor: colors.primaryLight,
            color: colors.primary,
            padding: '4px 12px',
            borderRadius: '9999px',
            fontSize: '12px',
            fontWeight: 700,
          }}
        >
          VERIFIED CATERER
        </span>
        <h1 style={{ fontSize: '28px', margin: '16px 0 8px 0', color: colors.textPrimary }}>
          Caterer Profile: {slug}
        </h1>
        <p style={{ color: colors.textSecondary, margin: 0 }}>
          Welcome to the public booking page powered by <strong>Caterly Booking</strong>. Menu
          showcase and quotation request form will be loaded here.
        </p>
      </header>
    </div>
  );
}
