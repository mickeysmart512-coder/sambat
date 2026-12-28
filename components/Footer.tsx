'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SITE_CONFIG } from '@/src/config/site';

export default function Footer() {
  const [content, setContent] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch('/api/site-content')
      .then((res) => (res.ok ? res.json() : ({} as Record<string, string>)))
      .then((data: Record<string, string>) => {
        if (data && typeof data === 'object') setContent(data);
      })
      .catch(() => {});
  }, []);

  const whatsappDigits = (content.whatsapp_number || SITE_CONFIG.whatsappNumber).replace(/\D/g, '');
  const phoneDisplay = content.phone_display || SITE_CONFIG.phoneDisplay;
  const bookingEmail = content.booking_email || SITE_CONFIG.bookingEmail;
  const instagramUrl = content.instagram_url || SITE_CONFIG.socials.instagram.url;
  const tiktokUrl = content.tiktok_url || SITE_CONFIG.socials.tiktok.url;
  const youtubeUrl = content.youtube_url || SITE_CONFIG.socials.youtube.url;

  const waUrl = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    'Hi DJ Sambat, I have an event booking inquiry.'
  )}`;

  return (
    <footer
      data-rope-tag="Footer Contact"
      style={{
        padding: '6rem 0 6.5rem',
        background: '#040406',
        borderTop: '1px solid rgba(255, 255, 255, 0.08)',
        position: 'relative',
      }}
    >
      <div className="container">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '3.5rem',
            marginBottom: '4rem',
          }}
        >
          {/* Brand */}
          <div style={{ gridColumn: 'span 2' }}>
            <Link
              href="/"
              style={{
                fontSize: '2rem',
                fontWeight: 900,
                textDecoration: 'none',
                color: '#fff',
                letterSpacing: '1px',
              }}
            >
              DJ <span className="neon-text-gold">SAMBAT</span>
            </Link>
            <p
              style={{
                color: '#888',
                lineHeight: 1.8,
                maxWidth: '420px',
                marginTop: '1rem',
                fontSize: '0.95rem',
              }}
            >
              {content.hero_copy || SITE_CONFIG.positioning}
            </p>
            <div style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <Link
                href="/booking"
                className="btn-primary"
                style={{ padding: '0.6rem 1.5rem', fontSize: '0.75rem' }}
              >
                BOOK EVENT NOW
              </Link>
              <Link
                href="/tickets"
                className="btn-secondary"
                style={{ padding: '0.6rem 1.5rem', fontSize: '0.75rem' }}
              >
                MY TICKETS
              </Link>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 style={{ fontSize: '0.85rem', color: '#fff', marginBottom: '1.5rem', letterSpacing: '0.1em' }}>
              EXPLORE
            </h4>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <li>
                <Link href="/" style={contactLink}>
                  HOME
                </Link>
              </li>
              <li>
                <Link href="/about" style={contactLink}>
                  BIOGRAPHY
                </Link>
              </li>
              <li>
                <Link href="/music" style={contactLink}>
                  MIXES &amp; DROPS
                </Link>
              </li>
              <li>
                <Link href="/experiences" style={contactLink}>
                  LIVE GALLERY
                </Link>
              </li>
              <li>
                <Link href="/tour" style={contactLink}>
                  TOUR &amp; TICKETS
                </Link>
              </li>
              <li>
                <Link href="/tickets" style={contactLink}>
                  VERIFY / FIND TICKET
                </Link>
              </li>
              <li>
                <Link href="/booking" style={{ ...contactLink, color: 'var(--accent-blue)', fontWeight: 700 }}>
                  BOOK AN EVENT
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact and social links */}
          <div>
            <h4 style={{ fontSize: '0.85rem', color: '#fff', marginBottom: '1.5rem', letterSpacing: '0.1em' }}>
              CONTACT &amp; SOCIAL
            </h4>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <li>
                <a href={`tel:${whatsappDigits}`} style={contactLink}>
                  Phone: {phoneDisplay}
                </a>
              </li>
              <li>
                <a href={`mailto:${bookingEmail}`} style={contactLink}>
                  Email: {bookingEmail}
                </a>
              </li>
              <li>
                <a href={waUrl} target="_blank" rel="noopener noreferrer" style={contactLink}>
                  WhatsApp
                </a>
              </li>
              <li>
                <a href={instagramUrl} target="_blank" rel="noopener noreferrer" style={contactLink}>
                  Instagram
                </a>
              </li>
              <li>
                <a href={tiktokUrl} target="_blank" rel="noopener noreferrer" style={contactLink}>
                  TikTok
                </a>
              </li>
              {/* <li>
                <a href={youtubeUrl} target="_blank" rel="noopener noreferrer" style={contactLink}>
                  YouTube
                </a>
              </li>
              <li>
                <Link href="/dashboard" style={contactLink}>
                  Client Portal
                </Link>
              </li> */}
            </ul>
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            paddingTop: '2rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <p style={{ color: '#666', fontSize: '0.8rem' }}>
            © {new Date().getFullYear()} DJ SAMBAT ENTERTAINMENT. ALL RIGHTS RESERVED.
          </p>
          <p style={{ color: '#666', fontSize: '0.8rem' }}>
            ENGINEERED &amp; BRANDED BY <strong style={{ color: '#fff' }}>TECHFROST</strong>
          </p>
        </div>
      </div>
    </footer>
  );
}

const contactLink: React.CSSProperties = {
  color: '#888',
  textDecoration: 'none',
  fontSize: '0.85rem',
  fontWeight: 600,
};
