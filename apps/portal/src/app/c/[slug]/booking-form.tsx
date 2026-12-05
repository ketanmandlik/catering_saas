'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

export interface PublicPackage {
  id: string;
  name: string;
  description: string | null;
  pricePaise?: number;
}

export default function BookingForm({
  packages,
  slug,
  source,
  defaultPackageId = '',
}: {
  packages: PublicPackage[];
  slug: string;
  source: 'QR' | 'WHATSAPP' | 'WEB';
  defaultPackageId?: string;
}) {
  const [status, setStatus] = useState<'editing' | 'submitting' | 'received'>('editing');
  const [error, setError] = useState('');
  const receipt = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (status === 'received') receipt.current?.focus({ preventScroll: true });
  }, [status]);
  const last = useRef({ key: '', body: '' });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== 'editing') return;
    const fields = new FormData(event.currentTarget);
    const selected = fields.get('packageId');
    const body = JSON.stringify({
      name: fields.get('name'),
      phone: fields.get('phone'),
      eventDate: fields.get('eventDate'),
      eventType: fields.get('eventType'),
      guestCount: Number(fields.get('guestCount')),
      packageId: selected || null,
      venue: fields.get('venue'),
      notes: fields.get('notes'),
      consent: fields.get('consent') === 'on',
      website: fields.get('website'),
      source,
    });
    if (body !== last.current.body) last.current = { body, key: crypto.randomUUID() };
    setStatus('submitting');
    setError('');
    try {
      const origin = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '');
      const result = await fetch(`${origin}/public/caterers/${encodeURIComponent(slug)}/inquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': last.current.key },
        body,
      });
      if (!result.ok) {
        setError(
          result.status === 429
            ? 'Too many requests. Please wait and try again.'
            : result.status === 422
              ? 'Check your details, including your Indian mobile number, and try again.'
              : 'The inquiry could not be sent. Please try again or contact the caterer directly.',
        );
        setStatus('editing');
        return;
      }
      setStatus('received');
    } catch {
      setError('We couldn’t reach Caterly. Check your connection and try again.');
      setStatus('editing');
    }
  }

  if (status === 'received') {
    return (
      <section className="booking-panel booking-received" id="quote" aria-live="polite">
        <h2 ref={receipt} tabIndex={-1}>Thank you — your inquiry has been received</h2>
        <p>The caterer will review your event details and reach out on the mobile number you provided with a tailored quotation.</p>
        <div>
          <button
            className="secondary"
            type="button"
            onClick={() => {
              last.current = { body: '', key: '' };
              setStatus('editing');
            }}
          >
            Send another inquiry
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="booking-panel" id="quote">
      <h2>Request a quotation</h2>
      <p className="booking-panel-sub">Share your event date, expected guest count, and menu preferences for a personalized quote.</p>
      <form className="booking-form" onSubmit={submit} aria-busy={status === 'submitting'}>
        <fieldset className="form-group">
          <legend>Your details</legend>
          <div className="form-fields">
            <label>
              Your name
              <input name="name" autoComplete="name" maxLength={120} placeholder="e.g., Priya Kulkarni" required />
            </label>
            <label>
              Mobile number
              <input name="phone" type="tel" autoComplete="tel" maxLength={24} placeholder="10-digit mobile number" required />
            </label>
          </div>
        </fieldset>
        <fieldset className="form-group">
          <legend>Event details</legend>
          <div className="form-fields">
            <label>
              Event date
              <input name="eventDate" type="date" required />
            </label>
            <label>
              Number of guests
              <input name="guestCount" type="number" inputMode="numeric" min="1" max="100000" placeholder="e.g., 150" required />
            </label>
            <label>
              Event type
              <input name="eventType" maxLength={80} placeholder="Wedding, reception, corporate…" required />
            </label>
            <label>
              Venue / locality (optional)
              <input name="venue" maxLength={200} placeholder="Banquet hall or area" />
            </label>
            {packages.length > 0 && (
              <label className="full">
                Menu preference (optional)
                <select name="packageId" defaultValue={defaultPackageId}>
                  <option value="">I’ll discuss it with the caterer</option>
                  {packages.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="full">
              Notes &amp; dietary requests (optional)
              <textarea name="notes" rows={3} maxLength={2000} placeholder="Jain options, live counters, meal timing…" />
            </label>
          </div>
        </fieldset>
        <div className="trap" aria-hidden="true">
          <label>
            Website
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <label className="consent full">
          <input type="checkbox" name="consent" required />
          <span>I agree to share these event details with the caterer so they can prepare and send a quotation.</span>
        </label>
        {error && (
          <p className="form-error full" role="alert">
            {error}
          </p>
        )}
        <button className="primary full" type="submit" disabled={status === 'submitting'}>
          {status === 'submitting' ? 'Sending inquiry…' : 'Send inquiry'}
        </button>
      </form>
    </section>
  );
}
