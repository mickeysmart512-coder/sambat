'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, Sparkles, Ticket as TicketIcon, AlertCircle, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import TicketPass, { type IssuedTicket } from '@/components/TicketPass';

type Tier = {
  id: string;
  name: string;
  description?: string | null;
  perks?: string | null;
  imageUrl?: string | null;
  price: number;
  quantity: number;
  sold: number;
  perOrderLimit?: number | null;
};

type Tour = {
  id: string;
  date: string;
  city: string;
  venue: string;
  currency: string;
  perOrderLimit: number;
  ticketMode: string;
  ticketImageUrl?: string | null;
  ticketTiers: Tier[];
};

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: currency || 'NGN',
    maximumFractionDigits: 0,
  }).format(amount);

const checkoutKey = (tourId: string) => `sambat_checkout_${tourId}`;

export default function TicketCheckout({
  tour,
  verifyReference,
  onClose,
}: {
  tour?: Tour | null;
  verifyReference?: string | null;
  onClose: () => void;
}) {
  const [step, setStep] = useState(verifyReference ? 4 : 1);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [form, setForm] = useState({ name: '', email: '', phone: '+234', notes: '' });
  const [loading, setLoading] = useState(Boolean(verifyReference));
  const [error, setError] = useState('');
  const [order, setOrder] = useState<any>(null);
  const [tickets, setTickets] = useState<IssuedTicket[]>([]);

  // Prefill buyer info from Supabase Auth if logged in
  useEffect(() => {
    const supabase = createClient();
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (data?.user) {
          setForm((prev) => ({
            ...prev,
            name: prev.name || data.user.user_metadata?.full_name || '',
            email: prev.email || data.user.email || '',
          }));
        }
      })
      .catch(() => {});
  }, []);

  // Restore saved draft for this tour when not verifying a Paystack redirect
  useEffect(() => {
    if (!tour || verifyReference) return;
    const saved = sessionStorage.getItem(checkoutKey(tour.id));
    if (saved) {
      try {
        const state = JSON.parse(saved);
        if (state.step && state.step < 4) setStep(state.step);
        if (state.quantities) setQuantities(state.quantities);
        if (state.form) setForm((prev) => ({ ...prev, ...state.form }));
      } catch {}
    }
  }, [tour, verifyReference]);

  useEffect(() => {
    if (!tour || verifyReference) return;
    sessionStorage.setItem(checkoutKey(tour.id), JSON.stringify({ step, quantities, form }));
  }, [step, quantities, form, tour, verifyReference]);

  // Verify Paystack redirect payment on mount
  useEffect(() => {
    if (!verifyReference) return;
    let active = true;
    setLoading(true);
    setError('');

    fetch(`/api/payments/verify?reference=${encodeURIComponent(verifyReference)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.verified) {
          throw new Error(data.error || 'Payment verification failed.');
        }
        if (!active) return;
        setOrder(data.order);
        setTickets(Array.isArray(data.tickets) ? data.tickets : []);
        if (data.order?.tour_id) {
          sessionStorage.removeItem(checkoutKey(data.order.tour_id));
          sessionStorage.removeItem(`${checkoutKey(data.order.tour_id)}_key`);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to confirm your payment.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [verifyReference]);

  const tiers = tour?.ticketTiers || [];
  const currency = tour?.currency || order?.currency || 'NGN';
  const amount = useMemo(
    () => tiers.reduce((sum, tier) => sum + tier.price * (quantities[tier.id] || 0), 0),
    [tiers, quantities]
  );

  const selected = tiers
    .filter((tier) => (quantities[tier.id] || 0) > 0)
    .map((tier) => ({ ...tier, count: quantities[tier.id] }));

  const totalCount = selected.reduce((sum, item) => sum + item.count, 0);

  const setQuantity = (tier: Tier, change: number) => {
    if (!tour) return;
    const remaining = Math.max(0, tier.quantity - tier.sold);
    const maxAllowed = Math.min(remaining, tier.perOrderLimit || tour.perOrderLimit);
    setQuantities((previous) => ({
      ...previous,
      [tier.id]: Math.max(0, Math.min(maxAllowed, (previous[tier.id] || 0) + change)),
    }));
  };

  const proceedToDetails = () => {
    if (!tour) return;
    if (!totalCount) {
      setError('Select at least one ticket to continue.');
      return;
    }
    if (totalCount > tour.perOrderLimit) {
      setError(`Maximum ${tour.perOrderLimit} tickets per order.`);
      return;
    }
    setError('');
    setStep(2);
  };

  const initiatePaystackPayment = async () => {
    if (!tour) return;
    setLoading(true);
    setError('');
    try {
      const storageKey = `${checkoutKey(tour.id)}_key`;
      let idempotencyKey = sessionStorage.getItem(storageKey);
      if (!idempotencyKey) {
        idempotencyKey = crypto.randomUUID();
        sessionStorage.setItem(storageKey, idempotencyKey);
      }

      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tourId: tour.id,
          items: selected.map((item) => ({ tierId: item.id, quantity: item.count })),
          ...form,
          idempotencyKey,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Could not initialize payment.');
      }

      if (result.alreadyPaid) {
        setOrder(result.order);
        setTickets(result.tickets || []);
        sessionStorage.removeItem(checkoutKey(tour.id));
        sessionStorage.removeItem(storageKey);
        setStep(4);
        return;
      }

      if (!result.authorizationUrl) {
        throw new Error('Payment gateway did not return a checkout URL.');
      }

      window.location.href = result.authorizationUrl;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Payment initialization failed.');
    } finally {
      setLoading(false);
    }
  };

  const isEventArtworkMode = tour?.ticketMode === 'EVENT_TICKET';
  const showCity = tour?.city || order?.tour?.city || 'DJ SAMBAT LIVE';
  const showDate = tour?.date || order?.tour?.date || '';
  const showVenue = tour?.venue || order?.tour?.venue || '';

  return (
    <div className="checkout-backdrop" role="dialog" aria-modal="true" aria-label="Ticket checkout">
      <section className="checkout-sheet glass-card">
        <button className="checkout-close" onClick={onClose} aria-label="Close checkout">
          ×
        </button>

        <div className="checkout-kicker">
          {showCity} {showDate ? `· ${showDate}` : ''}
        </div>
        <h2 className="checkout-title">
          {step === 4
            ? loading
              ? 'Verifying Payment...'
              : tickets.length > 0
              ? 'Your Official Pass'
              : 'Payment Status'
            : 'Reserve Your Entry'}
        </h2>

        {step < 4 && (
          <div className="checkout-steps">
            <span className={step >= 1 ? 'active' : ''}>1. Select Tickets</span>
            <span className={step >= 2 ? 'active' : ''}>2. Buyer Details</span>
            <span className={step >= 3 ? 'active' : ''}>3. Paystack Checkout</span>
          </div>
        )}

        {/* STEP 1: SELECT TICKETS */}
        {step === 1 && tour && (
          <>
            {isEventArtworkMode && tour.ticketImageUrl ? (
              <div
                style={{
                  marginBottom: '1.25rem',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  border: '1px solid rgba(252, 191, 73, 0.25)',
                }}
              >
                <img
                  src={tour.ticketImageUrl}
                  alt={`${tour.city} official event ticket`}
                  style={{ width: '100%', maxHeight: 220, objectFit: 'cover', display: 'block' }}
                />
              </div>
            ) : (
              <div
                style={{
                  marginBottom: '1.25rem',
                  padding: '0.85rem 1rem',
                  borderRadius: '12px',
                  background: 'rgba(252, 191, 73, 0.08)',
                  border: '1px solid rgba(252, 191, 73, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  fontSize: '0.82rem',
                  color: '#F3F0E8',
                }}
              >
                <Sparkles size={16} color="#FCBF49" />
                <span>
                  Platform Digital Pass — Instant scannable QR code issued upon Paystack confirmation.
                </span>
              </div>
            )}

            <div className="ticket-grid">
              {tiers.map((tier) => {
                const remaining = Math.max(0, tier.quantity - tier.sold);
                const artwork = tier.imageUrl || (isEventArtworkMode ? tour.ticketImageUrl : null);
                return (
                  <article className="ticket-card" key={tier.id}>
                    {artwork && <img src={artwork} alt={tier.name} loading="lazy" />}
                    <div className="ticket-card-body">
                      <span>{remaining > 0 ? `${remaining} REMAINING` : 'SOLD OUT'}</span>
                      <h3>{tier.name}</h3>
                      <p>{tier.description || tier.perks || `${tour.city} · ${tour.venue}`}</p>
                      <strong>{money(tier.price, currency)}</strong>
                      <div className="quantity">
                        <button
                          type="button"
                          onClick={() => setQuantity(tier, -1)}
                          aria-label={`Remove ${tier.name}`}
                        >
                          −
                        </button>
                        <b>{quantities[tier.id] || 0}</b>
                        <button
                          type="button"
                          onClick={() => setQuantity(tier, 1)}
                          disabled={remaining <= 0}
                          aria-label={`Add ${tier.name}`}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {!tiers.length && (
              <p className="checkout-error">
                Tickets have not been configured for this show yet. Please check back shortly.
              </p>
            )}

            <CheckoutFooter
              total={amount}
              currency={currency}
              label="Continue"
              onClick={proceedToDetails}
            />
          </>
        )}

        {/* STEP 2: BUYER DETAILS */}
        {step === 2 && tour && (
          <>
            <div className="checkout-form">
              <label>
                Full Name
                <input
                  autoComplete="name"
                  placeholder="Chukwuma Adeleke"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </label>
              <label>
                Email Address (for digital ticket receipt)
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </label>
              <label>
                WhatsApp / Phone Number
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="+2348012345678"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </label>
              <label>
                Notes <em>(optional)</em>
                <textarea
                  rows={2}
                  placeholder="VIP table preference or arrival note..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </label>
            </div>
            <CheckoutFooter
              total={amount}
              currency={currency}
              label="Review Order"
              onClick={() => {
                if (!form.name.trim() || !/^\S+@\S+\.\S+$/.test(form.email.trim()) || form.phone.trim().length < 8) {
                  setError('Enter a valid full name, email address, and WhatsApp/phone number.');
                } else {
                  setError('');
                  setStep(3);
                }
              }}
              back={() => setStep(1)}
            />
          </>
        )}

        {/* STEP 3: REVIEW & PAYSTACK */}
        {step === 3 && tour && (
          <>
            <div className="order-summary">
              {selected.map((item) => (
                <p key={item.id}>
                  <span>
                    {item.count} × {item.name}
                  </span>
                  <b>{money(item.price * item.count, currency)}</b>
                </p>
              ))}
              <hr style={{ borderColor: 'rgba(255,255,255,0.08)' }} />
              <p>
                <span>Ticket Holder</span>
                <b>{form.name}</b>
              </p>
              <p>
                <span>Receipt Email</span>
                <b>{form.email}</b>
              </p>
              <p>
                <span>WhatsApp</span>
                <b>{form.phone}</b>
              </p>
            </div>

            <div
              style={{
                marginTop: '1rem',
                padding: '0.85rem 1rem',
                borderRadius: '10px',
                background: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                fontSize: '0.8rem',
                color: '#d1fae5',
              }}
            >
              <ShieldCheck size={16} color="#10B981" />
              <span>
                Secured by Paystack — pay seamlessly via Card, Bank Transfer, USSD, or OPay.
              </span>
            </div>

            <CheckoutFooter
              total={amount}
              currency={currency}
              label={loading ? 'Connecting to Paystack…' : 'Pay with Paystack'}
              onClick={initiatePaystackPayment}
              back={() => setStep(2)}
              disabled={loading}
            />
          </>
        )}

        {/* STEP 4: PAYMENT VERIFIED & ISSUED QR PASSES */}
        {step === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {loading ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                <Loader2
                  size={36}
                  color="#FCBF49"
                  style={{ margin: '0 auto 1rem', animation: 'spin 1s linear infinite' }}
                />
                <p style={{ color: '#C8C0B9' }}>Confirming your payment with Paystack...</p>
              </div>
            ) : error ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
                <AlertCircle size={40} color="#ef4444" style={{ margin: '0 auto 1rem' }} />
                <h3 style={{ marginBottom: '0.5rem' }}>Payment Not Confirmed</h3>
                <p style={{ color: '#fca5a5', fontSize: '0.9rem', marginBottom: '1.5rem' }}>{error}</p>
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  {tour && (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setError('');
                        setStep(1);
                      }}
                    >
                      Try Again
                    </button>
                  )}
                  <button type="button" className="btn-secondary" onClick={onClose}>
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div
                  style={{
                    padding: '1rem 1.25rem',
                    borderRadius: '14px',
                    background: 'rgba(16, 185, 129, 0.1)',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800, color: '#6ee7b7', fontSize: '0.9rem' }}>
                      ✓ Payment Confirmed ({order?.reference})
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#C8C0B9' }}>
                      {showVenue} · Issued to {order?.email}
                    </div>
                  </div>
                  <Link
                    href={`/tickets?ref=${encodeURIComponent(order?.reference || '')}&email=${encodeURIComponent(order?.email || '')}`}
                    className="btn-secondary"
                    style={{ fontSize: '0.72rem', padding: '0.45rem 0.9rem', gap: '0.35rem' }}
                  >
                    <TicketIcon size={13} /> Open Full Receipt
                  </Link>
                </div>

                <div style={{ display: 'grid', gap: '1rem' }}>
                  {tickets.map((ticket) => (
                    <TicketPass
                      key={ticket.id}
                      ticket={{ ...ticket, tour: ticket.tour || order?.tour }}
                      orderReference={order?.reference}
                      customArtworkUrl={
                        order?.tour?.ticket_mode === 'EVENT_TICKET'
                          ? order?.tour?.ticket_image_url
                          : null
                      }
                    />
                  ))}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <Link href="/dashboard" style={{ color: '#FCBF49', fontSize: '0.82rem', fontWeight: 700 }}>
                    View in My Dashboard →
                  </Link>
                  <button type="button" className="btn-primary" onClick={onClose}>
                    Done
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {step < 4 && error && <p className="checkout-error">{error}</p>}
      </section>
    </div>
  );
}

function CheckoutFooter({
  total,
  currency,
  label,
  onClick,
  back,
  disabled,
}: {
  total: number;
  currency: string;
  label: string;
  onClick: () => void;
  back?: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="checkout-footer">
      {back && (
        <button type="button" className="btn-secondary" onClick={back}>
          Back
        </button>
      )}
      <span>
        Total <b>{money(total, currency)}</b>
      </span>
      <button type="button" className="btn-primary" disabled={disabled} onClick={onClick}>
        {label}
      </button>
    </div>
  );
}
