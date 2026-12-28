'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import TicketCheckout from '@/components/TicketCheckout';
import Reveal from '@/components/Reveal';
import { CheckCircle2, Ticket } from 'lucide-react';

function TourPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const paymentRef = searchParams.get('payment_ref') || searchParams.get('reference');
  const showId = searchParams.get('show');

  const [tours, setTours] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTour, setSelectedTour] = useState<any>(null);
  const [pastVenues, setPastVenues] = useState('The Good Beach · Eko Hotel · Quilox · Landmark · The Terrace');
  const [waitlistStatus, setWaitlistStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [waitlistError, setWaitlistError] = useState('');

  useEffect(() => {
    Promise.all([
      fetch('/api/tours').then((res) => (res.ok ? res.json() : [])),
      fetch('/api/events').then((res) => (res.ok ? res.json() : [])),
      fetch('/api/site-content').then((res) => (res.ok ? res.json() : ({} as Record<string, string>))),
    ])
      .then(([tourRows, eventRows, siteContent]: [any[], any[], Record<string, string>]) => {
        const list = Array.isArray(tourRows) ? tourRows : [];
        setTours(list);
        setEvents(Array.isArray(eventRows) ? eventRows : []);
        if (siteContent?.past_venues) {
          setPastVenues(siteContent.past_venues);
        }
        if (showId && !paymentRef) {
          const matched = list.find((t: any) => t.id === showId && t.status !== 'SOLD OUT');
          if (matched) setSelectedTour(matched);
        }
      })
      .catch(() => {
        setTours([]);
        setEvents([]);
      })
      .finally(() => setLoading(false));
  }, [showId, paymentRef]);

  const handleCloseModal = () => {
    setSelectedTour(null);
    if (paymentRef || showId) {
      router.replace('/tour');
    }
  };

  const visibleShows = tours.filter((tour) => tour.ticketingEnabled !== false);

  return (
    <>
      <section style={{ padding: '9rem 0 5rem' }} data-rope-tag="Live Shows & Passes">
        <div className="container">
          <Reveal>
            <div style={{ textAlign: 'center', marginBottom: '4rem' }}>
              <div className="badge-live" style={{ marginBottom: '1rem' }}>
                <span className="pulse-dot" />
                <span>LIVE SHOWS &amp; OFFICIAL PASSES</span>
              </div>
              <h1 className="section-title">
                The <span className="text-gradient">Vibe Tour</span> {new Date().getFullYear()}
              </h1>
              <p style={{ color: '#9C948E', fontSize: '1.1rem', maxWidth: 620, margin: '0 auto 1.5rem' }}>
                Select your pass tier and complete secure Paystack checkout for instant digital QR entry.
              </p>
              <Link href="/tickets" className="btn-secondary" style={{ fontSize: '0.78rem', gap: '0.45rem', textDecoration: 'none' }}>
                <Ticket size={15} /> Retrieve or Verify a Ticket →
              </Link>
            </div>
          </Reveal>

          {loading ? (
            <div className="glass-card" style={{ padding: '3rem', textAlign: 'center', color: '#FCBF49' }}>
              Loading upcoming tour schedule…
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
              {visibleShows.length > 0 ? (
                visibleShows.map((tour, index) => {
                  const isSoldOut = (tour.status || '').toUpperCase() === 'SOLD OUT';
                  const isLive = (tour.status || '').toUpperCase() === 'LIVE';
                  const minPrice =
                    Array.isArray(tour.ticketTiers) && tour.ticketTiers.length > 0
                      ? Math.min(...tour.ticketTiers.map((t: any) => Number(t.price || 0)))
                      : null;

                  return (
                    <Reveal key={tour.id || index} delay={index * 60}>
                      <div
                        className="glass-card"
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                          gap: '1.5rem',
                          padding: '2.2rem 2.5rem',
                          alignItems: 'center',
                          borderLeft: isSoldOut
                            ? '4px solid #666'
                            : isLive
                            ? '4px solid #10B981'
                            : '4px solid var(--accent-gold)',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '1.3rem', fontWeight: 900, color: 'var(--accent-gold)' }}>
                            {tour.date}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#9C948E', marginTop: '0.25rem' }}>
                            {tour.ticketMode === 'EVENT_TICKET' ? 'CUSTOM EVENT PASS' : 'PLATFORM PASS'}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: '1.7rem', fontWeight: 900, letterSpacing: '0.5px' }}>
                            {tour.city}
                          </div>
                          <div style={{ color: '#aaa', fontWeight: 500, fontSize: '1rem' }}>{tour.venue}</div>
                        </div>

                        <div>
                          {minPrice !== null && minPrice > 0 && (
                            <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#FCBF49' }}>
                              From {tour.currency || 'NGN'} {minPrice.toLocaleString()}
                            </div>
                          )}
                          <div style={{ fontSize: '0.75rem', color: '#888' }}>
                            {Array.isArray(tour.ticketTiers) ? `${tour.ticketTiers.length} tier(s)` : 'Digital Entry'}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            onClick={() => !isSoldOut && setSelectedTour(tour)}
                            disabled={isSoldOut}
                            className={isSoldOut ? 'btn-secondary' : 'btn-primary'}
                            style={{
                              padding: '0.85rem 2.2rem',
                              fontSize: '0.88rem',
                              opacity: isSoldOut ? 0.5 : 1,
                              cursor: isSoldOut ? 'not-allowed' : 'pointer',
                            }}
                          >
                            {isSoldOut ? 'SOLD OUT' : 'GET TICKETS'}
                          </button>
                        </div>
                      </div>
                    </Reveal>
                  );
                })
              ) : (
                <div className="glass-card" style={{ padding: '3rem', textAlign: 'center' }}>
                  <h3 style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>No Active Ticket Drops Right Now</h3>
                  <p style={{ color: '#9C948E', maxWidth: 520, margin: '0 auto' }}>
                    New show announcements are on the way. Join the VIP Priority List below for first access.
                  </p>
                  {waitlistStatus === 'saved' ? <p style={{ color: '#6ee7b7', marginTop: '1rem' }}>You&apos;re on the VIP Priority List!</p> : <form aria-label="VIP Priority Alert signup" onSubmit={async (event) => {
                    event.preventDefault(); setWaitlistStatus('saving'); setWaitlistError('');
                    const formElement = event.currentTarget; const values = new FormData(formElement);
                    try {
                      const response = await fetch('/api/waitlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: String(values.get('name') || ''), contact: String(values.get('contact') || ''), source: 'tour' }) });
                      const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Could not save waitlist entry');
                      setWaitlistStatus('saved'); formElement.reset();
                    } catch (error) { setWaitlistStatus('error'); setWaitlistError(error instanceof Error ? error.message : 'Could not join the waitlist.'); }
                  }} className="tour-alert-form">
                    <input name="name" required placeholder="Your full name" aria-label="Your full name" />
                    <input name="contact" required placeholder="WhatsApp number or email" aria-label="WhatsApp number or email" />
                    <button className="btn-primary" type="submit" disabled={waitlistStatus === 'saving'}>{waitlistStatus === 'saving' ? 'Saving…' : 'Get VIP Alerts'}</button>
                  </form>}
                  {waitlistError && <p role="alert" style={{ color: '#fda4af', marginTop: '.75rem' }}>{waitlistError}</p>}
                </div>
              )}

              {/* VIP Priority Waitlist */}
              <Reveal delay={120}>
                <div className="glass-card" style={{ padding: '3rem', marginTop: '2rem', textAlign: 'center' }}>
                  <h3 style={{ fontSize: '1.6rem', marginBottom: '.8rem' }}>
                    VIP Priority Access &amp; Event Alerts
                  </h3>
                  <p style={{ color: '#aaa', marginBottom: '1.5rem' }}>
                    Get notified first when the next show drops or VIP tables open up.
                  </p>

                  {waitlistStatus === 'saved' ? (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.9rem 1.5rem',
                        borderRadius: '12px',
                        background: 'rgba(16, 185, 129, 0.14)',
                        border: '1px solid rgba(16, 185, 129, 0.3)',
                        color: '#6ee7b7',
                        fontWeight: 700,
                      }}
                    >
                      <CheckCircle2 size={18} /> You&apos;re on the VIP Priority List!
                    </div>
                  ) : (
                    <form
                      onSubmit={async (event) => {
                        event.preventDefault();
                        setWaitlistStatus('saving');
                        setWaitlistError('');
                        const formElement = event.currentTarget;
                        const form = new FormData(formElement);
                        const name = String(form.get('name') || '');
                        const contact = String(form.get('contact') || '');
                        try {
                          const response = await fetch('/api/waitlist', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ name, contact, source: 'tour' }),
                          });
                          const result = await response.json();
                          if (!response.ok) throw new Error(result.error || 'Could not save waitlist entry');
                          setWaitlistStatus('saved');
                          formElement.reset();
                        } catch (error) {
                          setWaitlistStatus('error');
                          setWaitlistError(
                            error instanceof Error ? error.message : 'Could not join the waitlist.'
                          );
                        }
                      }}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                        justifyContent: 'center',
                      }}
                    >
                      <input
                        name="name"
                        required
                        placeholder="Your full name"
                        aria-label="Your full name"
                        style={{ maxWidth: 260 }}
                      />
                      <input
                        name="contact"
                        required
                        placeholder="WhatsApp number or email"
                        aria-label="WhatsApp number or email"
                        style={{ maxWidth: 280 }}
                      />
                      <button
                        type="submit"
                        disabled={waitlistStatus === 'saving'}
                        className="btn-primary"
                        style={{ padding: '1rem 1.8rem' }}
                      >
                        {waitlistStatus === 'saving' ? 'Saving…' : 'Join VIP Waitlist'}
                      </button>
                    </form>
                  )}

                  {waitlistError && (
                    <p style={{ color: '#fda4af', marginTop: '0.75rem', fontSize: '0.85rem' }}>{waitlistError}</p>
                  )}

                  <div style={{ marginTop: '2.5rem', textAlign: 'left', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1.5rem' }}>
                    <h4 style={{ fontSize: '0.9rem', color: '#FCBF49' }}>Past Shutdowns &amp; Notable Venues</h4>
                    <p style={{ color: '#aaa', marginTop: '.5rem' }}>{pastVenues}</p>
                  </div>
                </div>
              </Reveal>

              {/* Multi-artist Events Section */}
              {events.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
                  {events.map((event) => {
                    const tiers = Array.isArray(event.ticketTiers) ? event.ticketTiers : [];
                    const remaining = tiers.reduce((sum: number, tier: any) => sum + Number(tier.remaining || 0), 0);
                    const soldOut = tiers.length === 0 || remaining <= 0;
                    return (
                      <article key={event.id} className="glass-card" style={{ overflow: 'hidden' }}>
                        {event.bannerUrl && <img src={event.bannerUrl} alt={event.eventTitle} style={{ width: '100%', height: 180, objectFit: 'cover' }} />}
                        <div style={{ padding: '1.35rem' }}>
                          <div style={{ color: '#FCBF49', fontSize: '0.72rem', fontWeight: 900 }}>{event.artistName}</div>
                          <h3 style={{ margin: '0.35rem 0' }}>{event.eventTitle}</h3>
                          <p style={{ color: '#9C948E', fontSize: '0.85rem', minHeight: 42 }}>{event.description}</p>
                          <div style={{ color: '#C8C0B9', fontSize: '0.82rem', margin: '0.75rem 0' }}>{event.venueName} · {event.eventDate} {event.eventTime}</div>
                          {!event.isAuthorizedSeller ? (
                            <span className="btn-secondary" style={{ display: 'inline-flex', cursor: 'default' }}>{event.externalInfoLabel || 'Partner Showcase / Info Only'}</span>
                          ) : soldOut ? (
                            <button className="btn-secondary" disabled>SOLD OUT</button>
                          ) : (
                            <Link className="btn-primary" href={`/events/${event.slug}`}>BUY TICKETS</Link>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {(selectedTour || paymentRef) && (
        <TicketCheckout
          tour={selectedTour}
          verifyReference={paymentRef}
          onClose={handleCloseModal}
        />
      )}
    </>
  );
}

export default function TourPage() {
  return (
    <main style={{ minHeight: '100vh', background: '#070709', color: '#fff' }}>
      <Navigation />
      <Suspense fallback={<div style={{ padding: '10rem 2rem', textAlign: 'center', color: '#FCBF49' }}>Loading Tour Schedule…</div>}>
        <TourPageContent />
      </Suspense>
      <Footer />
    </main>
  );
}
