'use client';

import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, Printer, Ticket as TicketIcon, MapPin, Calendar } from 'lucide-react';

export type IssuedTicket = {
  id: string;
  ticket_code: string;
  qr_payload: string;
  tier_name: string;
  holder_name: string;
  holder_email: string;
  holder_phone: string;
  status: string;
  checked_in_at?: string | null;
  tour?: {
    city?: string;
    venue?: string;
    date?: string;
    ticket_mode?: string;
    ticket_image_url?: string | null;
  };
};

export default function TicketPass({
  ticket,
  orderReference,
  customArtworkUrl,
}: {
  ticket: IssuedTicket;
  orderReference?: string;
  customArtworkUrl?: string | null;
}) {
  const artwork = customArtworkUrl || ticket.tour?.ticket_image_url || null;
  const isCheckedIn = ticket.status === 'CHECKED_IN';
  const isCancelled = ticket.status === 'CANCELLED';

  return (
    <article
      className="glass-card"
      style={{
        overflow: 'hidden',
        border: isCancelled
          ? '1px solid rgba(239, 68, 68, 0.45)'
          : '1px solid rgba(252, 191, 73, 0.35)',
        background: 'linear-gradient(145deg, #141110 0%, #090808 100%)',
        textAlign: 'left',
      }}
    >
      {artwork && (
        <div style={{ position: 'relative', maxHeight: 200, overflow: 'hidden', background: '#000' }}>
          <img
            src={artwork}
            alt={`${ticket.tier_name} event ticket`}
            style={{ width: '100%', height: 200, objectFit: 'cover', display: 'block' }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(to top, #141110 0%, transparent 60%)',
            }}
          />
        </div>
      )}

      <div
        style={{
          padding: '1.5rem',
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          gap: '1.25rem',
          alignItems: 'center',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
            <TicketIcon size={14} color="#FCBF49" />
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: '#FCBF49',
                textTransform: 'uppercase',
              }}
            >
              DJ SAMBAT OFFICIAL PASS · {ticket.tier_name}
            </span>
          </div>

          <h4 style={{ fontSize: '1.25rem', fontWeight: 900, marginBottom: '0.5rem', color: '#fff' }}>
            {ticket.tour?.city || 'LIVE SHOW'} — {ticket.tour?.venue || 'Main Venue'}
          </h4>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.85rem',
              fontSize: '0.8rem',
              color: '#C8C0B9',
              marginBottom: '0.75rem',
            }}
          >
            {ticket.tour?.date && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <Calendar size={13} color="#E63918" /> {ticket.tour.date}
              </span>
            )}
            {ticket.tour?.venue && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <MapPin size={13} color="#E63918" /> {ticket.tour.venue}
              </span>
            )}
          </div>

          <div style={{ fontSize: '0.8rem', color: '#9C948E', lineHeight: 1.6 }}>
            <div>
              Holder: <strong style={{ color: '#fff' }}>{ticket.holder_name}</strong>
            </div>
            <div>
              Code:{' '}
              <strong style={{ color: '#FCBF49', fontFamily: 'var(--font-mono)', letterSpacing: '0.06em' }}>
                {ticket.ticket_code}
              </strong>
            </div>
            {orderReference && (
              <div>
                Order Ref: <span style={{ color: '#ccc' }}>{orderReference}</span>
              </div>
            )}
          </div>

          <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.25rem 0.7rem',
                borderRadius: '999px',
                fontSize: '0.68rem',
                fontWeight: 800,
                background: isCancelled
                  ? 'rgba(239,68,68,0.18)'
                  : isCheckedIn
                  ? 'rgba(251,191,36,0.18)'
                  : 'rgba(16,185,129,0.18)',
                color: isCancelled ? '#fca5a5' : isCheckedIn ? '#fde68a' : '#6ee7b7',
              }}
            >
              <CheckCircle2 size={12} />
              {isCancelled ? 'CANCELLED' : isCheckedIn ? 'CHECKED IN' : 'VALID FOR ENTRY'}
            </span>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-secondary"
              style={{ padding: '0.3rem 0.8rem', fontSize: '0.68rem', gap: '0.35rem' }}
            >
              <Printer size={12} /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={() => {
                const phone = String(ticket.holder_phone || '').replace(/\D/g, '');
                if (!phone) return;
                const message = `Your official digital ticket: ${ticket.ticket_code}\n${ticket.qr_payload || ''}`;
                window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
              }}
              className="btn-secondary"
              style={{ padding: '0.3rem 0.8rem', fontSize: '0.68rem' }}
            >
              Send Copy to WhatsApp
            </button>
          </div>
        </div>

        <div
          style={{
            background: '#ffffff',
            padding: '0.65rem',
            borderRadius: '12px',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <QRCodeSVG
            value={ticket.qr_payload || ticket.ticket_code}
            size={106}
            level="M"
            includeMargin={false}
          />
        </div>
      </div>
    </article>
  );
}
