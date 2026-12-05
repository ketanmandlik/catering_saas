import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import BookingForm from './booking-form';
import CatererImage from './caterer-image';
import SectionMenu from './section-menu';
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

  const sections = [
    { id: 'home', label: 'Home', visible: true },
    { id: 'about', label: 'About', visible: Boolean(page.description?.trim()) },
    { id: 'packages', label: 'Menu', visible: page.packages.length > 0 },
    { id: 'photos', label: 'Gallery', visible: page.galleryIds.length > 0 },
    { id: 'contact', label: 'Contact', visible: true },
  ].filter(({ visible }) => visible);
  const sectionLinks = sections.map(({ id, label }) => <a key={id} href={'#' + id}>{label}</a>);
  const whatsapp = page.whatsapp ? 'https://wa.me/' + page.whatsapp.replace(/^\+/, '') : null;
  const area = [page.city, page.state].filter(Boolean).join(', ');

  return (
    <main className="booking-page" id="content">
      <header className="store-nav">
        <a className="store-brand" href="#home">
          {page.logoId && <CatererImage src={photo(page.logoId)} alt="" width={40} height={40} />}
          <span>{page.name}</span>
        </a>
        <nav className="store-links" aria-label="Storefront sections">{sectionLinks}</nav>
        <div className="store-nav-actions">
          <SectionMenu>{sectionLinks}</SectionMenu>
          <a className="primary" href="#quote">Enquire</a>
        </div>
      </header>

      <section id="home" className={'store-hero' + (page.galleryIds.length ? ' store-hero-with-photo' : '')} aria-labelledby="business-name">
        <div className="hero-arc" aria-hidden="true" />
        <div className="store-hero-copy">
          <span className="lotus" aria-hidden="true" />
          <p className="store-location">{area}</p>
          <h1 id="business-name">{page.name}</h1>
          {page.tagline && <p className="store-tagline">{page.tagline}</p>}
          <div className="store-actions">
            <a className="primary" href="#quote">Request a quotation</a>
            {page.packages.length > 0 && <a className="store-link" href="#packages">View menu <span aria-hidden="true">↓</span></a>}
          </div>
        </div>
        {page.galleryIds.length > 0 && (
          <div className="store-hero-media">
            <CatererImage src={photo(page.galleryIds[0])} alt="" width={640} height={480} fetchPriority="high" />
          </div>
        )}
      </section>

      {page.description?.trim() && (
        <section className="store-section store-about" id="about" aria-labelledby="about-title">
          {page.galleryIds.length > 1 && <div className="story-image"><CatererImage src={photo(page.galleryIds[1])} alt="" width={480} height={540} loading="lazy" /></div>}
          <div className="story-text"><h2 id="about-title">About the caterer</h2>
          <p>{page.description}</p></div>
        </section>
      )}

      {page.packages.length > 0 && (
        <section className="store-section" id="packages" aria-labelledby="packages-title">
          <div className="menu-heading"><span className="lotus" aria-hidden="true" /><h2 id="packages-title">Menu packages</h2></div>
          <div className="booking-packages">
            {page.packages.map((item) => (
              <article key={item.id}>
                <div>
                  <h3>{item.name}</h3>
                  {item.description && <p className="pkg-desc">{item.description}</p>}
                </div>
                <div className="pkg-footer">
                  {item.pricePaise !== undefined ? (
                    <p className="price">{currency.format(item.pricePaise / 100)} / guest</p>
                  ) : (
                    <span>Custom pricing on quote</span>
                  )}
                  <a className="store-link" href={'?pkg=' + encodeURIComponent(item.id) + '#quote'}>
                    Select <span aria-hidden="true">→</span>
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {page.galleryIds.length > 0 && (
        <section className="store-section" id="photos" aria-labelledby="photos-title">
          <h2 id="photos-title">Food &amp; event gallery</h2>
          <div className="booking-gallery" data-count={page.galleryIds.length}>
            {page.galleryIds.map((id, index) => (
              <CatererImage
                className="booking-photo"
                key={id}
                src={photo(id)}
                alt={page.name + ' gallery photo ' + (index + 1)}
                loading="lazy"
                width={400}
                height={300}
              />
            ))}
          </div>
          <p className="gallery-fallback">Photos are temporarily unavailable.</p>
        </section>
      )}

      <div className="store-section store-quote">
        <BookingForm slug={slug} packages={page.packages} source={source} defaultPackageId={defaultPackageId} />
      </div>

      <footer className="store-section store-contact" id="contact">
        <span className="lotus" aria-hidden="true" />
        <div>
          <h2>Contact</h2>
          <p>{page.name} · {area}</p>
          {page.serviceAreas && <p>Serving {page.serviceAreas}</p>}
        </div>
        <div className="store-actions">
          <a className="secondary" href={'tel:' + page.phone}>Call {page.phone}</a>
          {whatsapp && <a className="secondary" href={whatsapp}>Message on WhatsApp</a>}
        </div>
        <Link className="store-link" href="/">All caterers</Link>
      </footer>
    </main>
  );
}
