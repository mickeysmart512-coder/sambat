'use client';
import { useEffect, useState } from 'react';
import Navigation from '@/components/Navigation';
import MusicPlayer from '@/components/MusicPlayer';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { SITE_CONFIG } from '@/src/config/site';

export default function MusicPage() {
  const [whatsappNumber, setWhatsappNumber] = useState<string>(SITE_CONFIG.whatsappNumber);

  useEffect(() => {
    fetch('/api/site-content')
      .then((res) => (res.ok ? res.json() : ({} as Record<string, string>)))
      .then((data: Record<string, string>) => {
        if (data?.whatsapp_number) setWhatsappNumber(data.whatsapp_number);
      })
      .catch(() => {});
  }, []);

  const handleDropsInquiry = () => {
    const clean = whatsappNumber.replace(/\D/g, '');
    const msg = encodeURIComponent("Hi DJ Sambat, I'd like to order a custom DJ drop / intro jingle.");
    window.open(`https://wa.me/${clean}?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <main style={{ background: '#070709', minHeight: '100vh', color: '#fff' }}>
      <Navigation />
      <div style={{ paddingTop: '2rem' }}>
        <div className="container"><h1 className="section-title">DJ SAMBAT <span className="text-gradient">MUSIC</span></h1></div>
        <MusicPlayer />
      </div>

      <section className="section-padding" style={{ background: '#0a0a0f', borderTop: '1px solid rgba(255,255,255,0.06)' }} data-rope-tag="Custom Drops & Jingles">
        <div className="container">
          <div className="glass-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '3rem', padding: '3.5rem', alignItems: 'center' }}>
            <div>
              <div className="badge-live" style={{ marginBottom: '1rem' }}>
                <span>CUSTOM DROP QUOTE</span>
              </div>
              <h2 style={{ fontSize: '2.4rem', fontWeight: 900, marginBottom: '1.2rem' }}>
                CUSTOM <span className="neon-text-blue">DROPS</span> &amp; JINGLES
              </h2>
              <p style={{ color: '#aaa', marginBottom: '2rem', lineHeight: 1.8, fontSize: '1rem' }}>
                Order a custom DJ drop, intro jingle or event announcement for your brand, mixtape, podcast or show.
              </p>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <button type="button" onClick={handleDropsInquiry} className="btn-primary">
                  INQUIRE VIA WHATSAPP
                </button>
                <Link href="/booking" className="btn-secondary" style={{ padding: '0.8rem 1.8rem', borderRadius: '50px', fontSize: '0.8rem', fontWeight: 700 }}>
                  BOOK LIVE PERFORMANCE
                </Link>
              </div>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.02)', padding: '2.5rem', borderRadius: '16px', border: '1px solid var(--glass-border)' }}>
              <h4 style={{ color: 'var(--accent-gold)', marginBottom: '1.2rem', fontWeight: 900 }}>WHAT&apos;S INCLUDED:</h4>
              <ul style={{ color: '#ccc', fontSize: '0.95rem', lineHeight: 2.2, paddingLeft: '1.2rem' }}>
                <li>Studio Quality 24-bit WAV &amp; 320kbps MP3 Masters</li>
                <li>Dry Vocal Stems &amp; Wet FX (Laser Stabs, Delay, Reverb)</li>
                <li>Fast Turnaround within 48 Hours</li>
                <li>Standard Event &amp; Social Promo License</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
