import Link from 'next/link';

export default function UnpublishedBookingPage() {
  return (
    <main className="portal-shell">
      <section className="portal-empty" style={{ margin: '3rem auto' }}>
        <span className="portal-pill">Unavailable</span>
        <h1>Booking page unavailable</h1>
        <p>This catering page is either unpublished or the link is incorrect. Check the link or browse published caterers.</p>
        <div>
          <Link className="portal-btn-primary" href="/">
            Browse Caterly Booking
          </Link>
        </div>
      </section>
    </main>
  );
}
