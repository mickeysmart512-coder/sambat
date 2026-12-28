'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import TicketPass, { type IssuedTicket } from '@/components/TicketPass';
import { Search, Ticket } from 'lucide-react';

function TicketsContent() {
  const searchParams = useSearchParams();
  const codeParam = searchParams.get('code') || '';
  const refParam = searchParams.get('ref') || '';
  const emailParam = searchParams.get('email') || '';

  const [mode, setMode] = useState<'order' | 'code'>(codeParam ? 'code' : 'order');
  const [ticketCode, setTicketCode] = useState(codeParam);
  const [reference, setReference] = useState(refParam);
  const [email, setEmail] = useState(emailParam);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tickets, setTickets] = useState<IssuedTicket[]>([]);
  const [orderInfo, setOrderInfo] = useState<any>(null);

  const performLookup = async (params: { code?: string; ref?: string; email?: string }) => {
    setLoading(true);
    setError('');
    setTickets([]);
    setOrderInfo(null);

    try {
      const qs = new URLSearchParams();
      if (params.code) qs.set('code', params.code.trim().toUpperCase());
      if (params.ref) qs.set('ref', params.ref.trim().toUpperCase());
      if (params.email) qs.set('email', params.email.trim().toLowerCase());

      const res = await fetch(`/api/tickets?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ticket lookup failed.');

      if (params.code) {
        setTickets([data]);
        setOrderInfo(data.order || null);
      } else {
        setTickets(Array.isArray(data.tickets) ? data.tickets : []);
        setOrderInfo(data.order || null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate ticket.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (codeParam) {
      performLookup({ code: codeParam });
    } else if (refParam && emailParam) {
      performLookup({ ref: refParam, email: emailParam });
    }
  }, [codeParam, refParam, emailParam]);

  return (
    <section style={{ padding: '8rem 0 5rem', minHeight: '75vh' }} data-rope-tag="Digital Passes">
      <div className="container" style={{ maxWidth: 820 }}>
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <div className="badge-live" style={{ marginBottom: '1rem' }}>
            <Ticket size={14} /> DIGITAL PASS VERIFIER &amp; RECEIPTS
          </div>
          <h1 className="section-title">
            MY <span className="text-gradient">TICKETS</span>
          </h1>
          <p style={{ color: '#9C948E', maxWidth: 560, margin: '0 auto' }}>
            Retrieve your verified Paystack order receipt and scannable QR passes, or verify a ticket code.
          </p>
        </div>

        <div className="glass-card" style={{ padding: '2rem', marginBottom: '2.5rem' }}>
          <div className="ticket-mode-tabs" style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setMode('order')}
              className={mode === 'order' ? 'btn-primary' : 'btn-secondary'}
              style={{ fontSize: '0.78rem', padding: '0.6rem 1.25rem' }}
            >
              Find Order
            </button>
            <button
              type="button"
              onClick={() => setMode('code')}
              className={mode === 'code' ? 'btn-primary' : 'btn-secondary'}
              style={{ fontSize: '0.78rem', padding: '0.6rem 1.25rem' }}
            >
              Verify Code
            </button>
          </div>

          {mode === 'order' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                performLookup({ ref: reference, email });
              }}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem' }}
            >
              <input
                required
                placeholder="Order Ref (e.g. SMB-2026-XXXX)"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
              <input
                type="email"
                required
                placeholder="Email used at checkout"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button type="submit" disabled={loading} className="btn-primary" style={{ gap: '0.45rem' }}>
                <Search size={16} /> {loading ? 'Searching…' : 'Retrieve Passes'}
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                performLookup({ code: ticketCode });
              }}
              style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}
            >
              <input
                required
                placeholder="Ticket Code (e.g. SMBT-XXXX-XXXX)"
                value={ticketCode}
                onChange={(e) => setTicketCode(e.target.value)}
                style={{ flex: 1, minWidth: 220 }}
              />
              <button type="submit" disabled={loading} className="btn-primary" style={{ gap: '0.45rem' }}>
                <Search size={16} /> {loading ? 'Checking…' : 'Verify Pass'}
              </button>
            </form>
          )}

          {error && (
            <p style={{ color: '#fda4af', marginTop: '1rem', fontSize: '0.88rem' }}>{error}</p>
          )}
        </div>

        {orderInfo && (
          <div
            className="glass-card"
            style={{
              padding: '1.25rem 1.5rem',
              marginBottom: '1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.72rem', color: '#FCBF49', fontWeight: 800 }}>ORDER REFERENCE</div>
              <div style={{ fontWeight: 900, fontSize: '1.05rem' }}>{orderInfo.reference}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', color: '#9C948E', fontWeight: 800 }}>AMOUNT PAID</div>
              <div style={{ fontWeight: 900 }}>
                {orderInfo.currency || 'NGN'} {Number(orderInfo.amount || 0).toLocaleString()}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', color: '#9C948E', fontWeight: 800 }}>PAYMENT STATUS</div>
              <div style={{ fontWeight: 900, color: '#6ee7b7' }}>{orderInfo.status}</div>
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gap: '1.25rem' }}>
          {tickets.map((ticket) => (
            <TicketPass
              key={ticket.id}
              ticket={ticket}
              orderReference={orderInfo?.reference}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export default function TicketsPage() {
  return (
    <main style={{ minHeight: '100vh', background: '#090808', color: '#fff' }}>
      <Navigation />
      <Suspense fallback={<div style={{ padding: '10rem 2rem', textAlign: 'center', color: '#FCBF49' }}>Loading tickets…</div>}>
        <TicketsContent />
      </Suspense>
      <Footer />
    </main>
  );
}
