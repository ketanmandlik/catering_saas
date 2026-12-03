import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import BookingForm from './booking-form';
import type { PublicPackage } from './booking-form';
import './booking.css';

interface PageData {
  name: string;
  city: string;
  state: string;
  phone: string;
  whatsapp: string | null;
  serviceAreas: string;
  tagline: string | null;
  description: string | null;
  packages: PublicPackage[];
  logoId: string | null;
  galleryIds: string[];
}

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ source?: string | string[]; pkg?: string | string[] }>;
}

export const dynamic = 'force-dynamic';

const loadPage = cache(async (slug: string): Promise<PageData | null> => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) return null;
  const origin = (process.env.PORTAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(
    /\/$/,
    '',
  );
  const response = await fetch(`${origin}/public/caterers/${slug}`, { cache: 'no-store' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Booking page service unavailable.');
  return (await response.json()).data;
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) return { title: 'Booking page unavailable | Caterly', robots: { index: false } };
  const title = `${page.name} | Caterly Booking`;
  const description = page.tagline || `Request a catering quotation from ${page.name} in ${page.city}.`;
  return { title, description, openGraph: { title, description, type: 'website' } };
}

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export default async function CatererProfilePage({ params, searchParams }: PageProps) {
  const [{ slug }, { source: tracking, pkg }] = await Promise.all([params, searchParams]);
  const page = await loadPage(slug);
  if (!page) notFound();
  const source = tracking === 'qr' ? 'QR' : tracking === 'whatsapp' ? 'WHATSAPP' : 'WEB';
  const defaultPackageId = typeof pkg === 'string' ? pkg : '';
  const browserApi = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '');
  const photo = (id: string) => `${browserApi}/public/caterers/${slug}/media/${id}`;

  return (
    <main className="booking-page">
      <div className="booking-breadcrumb">
        <Link className="booking-back" href="/">
          ← All caterers
        </Link>
        <nav className="booking-nav-links" aria-label="Page sections">
          {page.galleryIds.length > 0 && <a href="#photos">Photos</a>}
          {page.packages.length > 0 && <a href="#packages">Menu packages</a>}
          <a href="#quote">Request quote</a>
        </nav>
      </div>

      <header className="booking-hero">
        <div className="booking-hero-head">
          {page.logoId ? (
            <img className="booking-logo" src={photo(page.logoId)} alt={`${page.name} logo`} width={72} height={72} />
          ) : (
            <div className="booking-monogram" aria-hidden="true">
              {page.name.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="booking-badges">
            <span className="booking-pill">Verified Caterer</span>
            <span className="booking-location">
              {page.city}, {page.state}
            </span>
          </div>
        </div>

        <div>
          <h1>{page.name}</h1>
          {page.tagline && <p className="booking-tagline">{page.tagline}</p>}
          {page.description && <p className="booking-description">{page.description}</p>}
          {page.serviceAreas && <p className="booking-service-areas">Serving {page.serviceAreas}</p>}
        </div>

        <div className="booking-actions">
          <a className="primary" href="#quote">
            Request a quotation
          </a>
          {page.whatsapp ? (
            <a className="secondary" href={`https://wa.me/${page.whatsapp.replace(/^\+/, '')}`}>
              Message on WhatsApp
            </a>
          ) : (
            <a className="secondary" href={`tel:${page.phone}`}>
              Call {page.phone}
            </a>
          )}
        </div>
      </header>

      {page.galleryIds.length > 0 && (
        <section aria-labelledby="photos">
          <h2 id="photos">Food &amp; event gallery</h2>
          <div className="booking-gallery">
            {page.galleryIds.map((id, index) => (
              <img
                className="booking-photo"
                key={id}
                src={photo(id)}
                alt={`${page.name} photo ${index + 1}`}
                loading="lazy"
                width={400}
                height={300}
              />
            ))}
          </div>
        </section>
      )}

      {page.packages.length > 0 && (
        <section aria-labelledby="packages">
          <h2 id="packages">Menu packages</h2>
          <div className="booking-packages">
            {page.packages.map((item) => (
              <article key={item.id}>
                <h3>{item.name}</h3>
                {item.description && <p className="pkg-desc">{item.description}</p>}
                <div className="pkg-footer">
                  {item.pricePaise !== undefined ? (
                    <p className="price">{currency.format(item.pricePaise / 100)} / guest</p>
                  ) : (
                    <span className="pkg-desc">Custom pricing on quote</span>
                  )}
                  <a className="pkg-select" href={`?pkg=${encodeURIComponent(item.id)}#quote`}>
                    Select →
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <BookingForm slug={slug} packages={page.packages} source={source} defaultPackageId={defaultPackageId} />
    </main>
  );
}
