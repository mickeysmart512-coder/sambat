'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import TicketPass, { type IssuedTicket } from '@/components/TicketPass';
import { createClient } from '@/lib/supabase/client';
import { LogOut, Ticket } from 'lucide-react';

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<any[]>([]);
  const [tickets, setTickets] = useState<IssuedTicket[]>([]);
  const [activeTab, setActiveTab] = useState<'tickets' | 'bookings'>('tickets');

  const supabase = createClient();

  useEffect(() => {
    const fetchUserAndData = async () => {
      try {
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        if (!currentUser) {
          router.push('/auth');
          return;
        }
        setUser(currentUser);

        const [bookingsRes, ticketsRes] = await Promise.all([
          fetch('/api/bookings'),
          fetch('/api/tickets'),
        ]);

        if (bookingsRes.ok) {
          const bData = await bookingsRes.json();
          setBookings(Array.isArray(bData) ? bData : []);
        }
        if (ticketsRes.ok) {
          const tData = await ticketsRes.json();
          setTickets(Array.isArray(tData) ? tData : []);
        }
      } catch (error) {
        console.error('Failed to load dashboard:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchUserAndData();
  }, [router]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  if (loading) {
    return (
      <main style={{ minHeight: '100vh', background: '#070709', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--accent-gold)', fontSize: '1.1rem', fontWeight: 700 }}>LOADING CLIENT PORTAL...</p>
      </main>
    );
  }

  const clientName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Client';
  const confirmedCount = bookings.filter((b) => (b.status || '').toUpperCase() === 'CONFIRMED').length;

  return (
    <main style={{ minHeight: '100vh', background: '#070709', color: '#fff' }}>
      <Navigation />

      <section style={{ padding: '7rem 0 5rem' }} data-rope-tag="Client Portal">
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '3rem', flexWrap: 'wrap', gap: '1.5rem' }}>
            <div>
              <h1 className="section-title" style={{ fontSize: '2.4rem', marginBottom: '0.5rem' }}>
                CLIENT <span className="text-gradient">PORTAL</span>
              </h1>
              <p style={{ color: '#9C948E' }}>
                Welcome back, <strong style={{ color: '#fff' }}>{clientName}</strong> ({user?.email}).
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <Link href="/tour" className="btn-secondary">
                <Ticket size={15} style={{ marginRight: 6 }} /> Buy Show Tickets
              </Link>
              <Link href="/booking" className="btn-primary">
                + Book Event
              </Link>
              <button type="button" onClick={handleSignOut} className="btn-secondary" style={{ gap: '0.4rem' }}>
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '3rem' }}>
            <div className="glass-card" style={{ padding: '1.5rem', borderLeft: '3px solid var(--accent-gold)' }}>
              <p style={{ color: '#9C948E', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>My Show Tickets</p>
              <h3 style={{ fontSize: '2.2rem', fontWeight: 900, color: 'var(--accent-gold)', marginTop: '0.4rem' }}>{tickets.length}</h3>
            </div>
            <div className="glass-card" style={{ padding: '1.5rem', borderLeft: '3px solid var(--glass-border)' }}>
              <p style={{ color: '#9C948E', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>Event Bookings</p>
              <h3 style={{ fontSize: '2.2rem', fontWeight: 900, marginTop: '0.4rem' }}>{bookings.length}</h3>
            </div>
            <div className="glass-card" style={{ padding: '1.5rem', borderLeft: '3px solid #10B981' }}>
              <p style={{ color: '#9C948E', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>Confirmed Events</p>
              <h3 style={{ fontSize: '2.2rem', fontWeight: 900, color: '#10B981', marginTop: '0.4rem' }}>{confirmedCount}</h3>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.75rem' }}>
            <button
              type="button"
              onClick={() => setActiveTab('tickets')}
              className={activeTab === 'tickets' ? 'btn-primary' : 'btn-secondary'}
              style={{ fontSize: '0.8rem' }}
            >
              Show Tickets ({tickets.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bookings')}
              className={activeTab === 'bookings' ? 'btn-primary' : 'btn-secondary'}
              style={{ fontSize: '0.8rem' }}
            >
              Event Bookings ({bookings.length})
            </button>
          </div>

          {activeTab === 'tickets' ? (
            tickets.length === 0 ? (
              <div className="glass-card" style={{ textAlign: 'center', padding: '4rem 1.5rem' }}>
                <p style={{ color: '#888', marginBottom: '1.25rem' }}>
                  No show tickets found under {user?.email}.
                </p>
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <Link href="/tour" className="btn-primary">Browse Upcoming Shows</Link>
                  <Link href="/tickets" className="btn-secondary">Lookup by Order Reference</Link>
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '1.25rem' }}>
                {tickets.map((ticket: any) => (
                  <TicketPass
                    key={ticket.id}
                    ticket={ticket}
                    orderReference={ticket.order?.reference}
                  />
                ))}
              </div>
            )
          ) : (
            <div className="glass-card" style={{ overflow: 'hidden', padding: '1.5rem' }}>
              {bookings.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                  <p style={{ color: '#888', marginBottom: '1.25rem' }}>You don&apos;t have any event bookings yet.</p>
                  <Link href="/booking" className="btn-primary">Book DJ Sambat for an Event</Link>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '650px' }}>
                    <thead>
                      <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--glass-border)' }}>
                        <th style={{ padding: '1rem', color: '#888', fontSize: '0.72rem' }}>REF / DATE</th>
                        <th style={{ padding: '1rem', color: '#888', fontSize: '0.72rem' }}>EVENT TYPE</th>
                        <th style={{ padding: '1rem', color: '#888', fontSize: '0.72rem' }}>LOCATION</th>
                        <th style={{ padding: '1rem', color: '#888', fontSize: '0.72rem' }}>QUOTE</th>
                        <th style={{ padding: '1rem', color: '#888', fontSize: '0.72rem' }}>STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((booking) => {
                        const st = (booking.status || 'PENDING').toUpperCase();
                        const isConfirmed = st === 'CONFIRMED' || st === 'COMPLETED';
                        const isPending = st === 'PENDING';
                        return (
                          <tr key={booking.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                            <td style={{ padding: '1rem' }}>
                              <div style={{ fontWeight: 800 }}>{booking.eventDate}</div>
                              <div style={{ fontSize: '0.75rem', color: '#9C948E' }}>
                                {booking.reference || booking.id.slice(0, 8)} {booking.eventTime ? `· ${booking.eventTime}` : ''}
                              </div>
                            </td>
                            <td style={{ padding: '1rem', textTransform: 'capitalize' }}>{booking.eventType}</td>
                            <td style={{ padding: '1rem', fontSize: '0.85rem', color: '#bbb' }}>
                              <div>{booking.state}</div>
                              <div style={{ fontSize: '0.75rem', color: '#777' }}>{booking.location}</div>
                            </td>
                            <td style={{ padding: '1rem', fontWeight: 800, color: 'var(--accent-gold)' }}>
                              ₦{(booking.totalPrice || 0).toLocaleString()}
                            </td>
                            <td style={{ padding: '1rem' }}>
                              <span
                                style={{
                                  padding: '0.3rem 0.75rem',
                                  borderRadius: '6px',
                                  fontSize: '0.7rem',
                                  fontWeight: 800,
                                  background: isConfirmed
                                    ? 'rgba(74, 222, 128, 0.15)'
                                    : isPending
                                    ? 'rgba(251, 191, 36, 0.15)'
                                    : 'rgba(239, 68, 68, 0.15)',
                                  color: isConfirmed ? '#4ade80' : isPending ? '#fbbf24' : '#ef4444',
                                }}
                              >
                                {st}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
      <Footer />
    </main>
  );
}
