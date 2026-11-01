import { colors } from '@caterly/ui-tokens';

export function App() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: colors.backgroundAlt }}>
      <header
        style={{
          backgroundColor: colors.surface,
          borderBottom: `1px solid ${colors.border}`,
          padding: '16px 32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              backgroundColor: colors.primary,
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: colors.textInverse,
              fontWeight: 'bold',
            }}
          >
            C
          </div>
          <h1 style={{ margin: 0, fontSize: '20px', color: colors.textPrimary }}>
            Caterly <span style={{ fontSize: '14px', color: colors.textSecondary }}>Admin</span>
          </h1>
        </div>
        <span
          style={{
            backgroundColor: colors.primaryLight,
            color: colors.primary,
            padding: '4px 12px',
            borderRadius: '9999px',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          Super Admin
        </span>
      </header>

      <main style={{ padding: '32px', maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
        <div
          style={{
            backgroundColor: colors.surface,
            borderRadius: '14px',
            border: `1px solid ${colors.border}`,
            padding: '24px',
            boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
          }}
        >
          <h2 style={{ marginTop: 0, color: colors.textPrimary }}>Platform Overview</h2>
          <p style={{ color: colors.textSecondary }}>
            Welcome to the Caterly Super Admin dashboard. Caterer onboarding, plan entitlements, and
            system audit trails will be managed here.
          </p>
        </div>
      </main>
    </div>
  );
}
