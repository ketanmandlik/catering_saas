import Link from 'next/link';

interface DirectoryCaterer {
  slug: string;
  name: string;
  city: string;
  state: string;
  tagline: string | null;
  serviceAreas: string;
  logoId: string | null;
}

export const dynamic = 'force-dynamic';

async function loadCaterers(
  search?: string,
): Promise<{ items: DirectoryCaterer[]; errorKind: 'none' | 'unreachable' | 'outdated' }> {
  const origin = (process.env.PORTAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(
    /\/$/,
    '',
  );
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  try {
    const response = await fetch(`${origin}/public/caterers${query}`, { cache: 'no-store' });
    if (response.status === 404) return { items: [], errorKind: 'outdated' };
    if (!response.ok) return { items: [], errorKind: 'unreachable' };
    const payload = await response.json();
    return { items: Array.isArray(payload?.data) ? payload.data : [], errorKind: 'none' };
  } catch {
    return { items: [], errorKind: 'unreachable' };
  }
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string | string[] }>;
}) {
  const params = await searchParams;
  const search = typeof params.search === 'string' ? params.search.trim() : '';
  const { items, errorKind } = await loadCaterers(search || undefined);
  const browserApi = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '');

  return (
    <main className="portal-shell">
      <section className="portal-hero">
        <span className="portal-pill">Verified Catering Directory</span>
        <h1>
          Book trusted caterers &amp; request <span>instant quotations</span>
        </h1>
        <p className="portal-lead">
          Browse published catering menus, inspect per-guest packages, or open a caterer’s shared booking link and QR
          code to send your event inquiry directly.
        </p>

        <form className="portal-search" action="/" method="get">
          <input
            type="search"
            name="search"
            defaultValue={search}
            aria-label="Search caterers by name, city, or service area"
            placeholder="Search by caterer name, city, or locality…"
          />
          <button className="portal-btn-primary" type="submit">
            Search caterers
          </button>
          {search && (
            <Link className="portal-btn-secondary" href="/">
              Clear
            </Link>
          )}
        </form>
      </section>

      <div className="portal-section-head">
        <h2>{search ? `Results for “${search}”` : 'Featured Caterers'}</h2>
        <span>{items.length} published {items.length === 1 ? 'caterer' : 'caterers'}</span>
      </div>

      {errorKind !== 'none' ? (
        <div className="portal-empty" role="alert">
          <h3>
            {errorKind === 'outdated'
              ? 'Restart the Caterly API server to enable the directory'
              : 'Caterly API is currently unreachable'}
          </h3>
          <p>
            {errorKind === 'outdated' ? (
              <>
                The running API process on port 4000 is serving an older build without{' '}
                <code>/api/v1/public/caterers</code>. Stop it (<code>Ctrl+C</code>) and restart with{' '}
                <code>pnpm --filter @caterly/api dev</code>.
              </>
            ) : (
              <>
                Start the backend API service (<code>pnpm --filter @caterly/api dev</code>) to browse published
                caterers and submit event inquiries.
              </>
            )}
          </p>
        </div>
      ) : items.length === 0 ? (
        <div className="portal-empty">
          <h3>{search ? 'No matching caterers found' : 'No published catering pages yet'}</h3>
          <p>
            {search
              ? 'Try another city, locality, or caterer name, or scan the caterer’s QR code directly.'
              : 'To showcase a catering business here, register in the Caterly Mobile App, open Business Profile, enable “Publish booking page”, and save.'}
          </p>
          {search && (
            <div>
              <Link className="portal-btn-secondary" href="/">
                Show all caterers
              </Link>
            </div>
          )}
        </div>
      ) : (
        <section className="portal-grid" aria-label="Published caterers">
          {items.map((caterer) => (
            <article className="caterer-card" key={caterer.slug}>
              <div className="caterer-card-top">
                {caterer.logoId ? (
                  <img
                    className="caterer-avatar"
                    src={`${browserApi}/public/caterers/${caterer.slug}/media/${caterer.logoId}`}
                    alt={`${caterer.name} logo`}
                    width={52}
                    height={52}
                  />
                ) : (
                  <div className="caterer-avatar" aria-hidden="true">
                    {caterer.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div>
                  <h3>{caterer.name}</h3>
                  <p className="caterer-location">
                    {caterer.city}, {caterer.state}
                  </p>
                </div>
              </div>

              {caterer.tagline && <p className="caterer-tagline">{caterer.tagline}</p>}
              {caterer.serviceAreas && <p className="caterer-areas">Serving {caterer.serviceAreas}</p>}

              <div className="caterer-card-footer">
                <Link className="portal-btn-primary" href={`/c/${caterer.slug}`}>
                  View menus &amp; request quote
                </Link>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
