'use client';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import Reveal from '@/components/Reveal';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SITE_CONFIG } from '@/src/config/site';

export default function AboutPage() {
  const [portrait, setPortrait] = useState('/images/sambat-stage-hero.jpg');
  const [content, setContent] = useState<Record<string, string>>({});

  useEffect(() => {
    Promise.all([
      fetch('/api/media?page=about&section=portrait').then((res) => (res.ok ? res.json() : [])),
      fetch('/api/site-content').then((res) => (res.ok ? res.json() : ({} as Record<string, string>))),
    ])
      .then(([rows, siteContent]: [any[], Record<string, string>]) => {
        if (Array.isArray(rows) && rows[0]?.media_url) setPortrait(rows[0].media_url);
        if (siteContent && typeof siteContent === 'object') setContent(siteContent);
      })
      .catch(() => {});
  }, []);

  const heading = content.about_heading || 'THE VOICE OF THE NIGHT';
  const bio1 =
    content.about_bio_1 ||
    `${SITE_CONFIG.positioning} He can host entrances and reception moments, guide peak-hour transitions alongside a resident DJ, or deliver a full DJ and sound set when the event needs it.`;
  const bio2 =
    content.about_bio_2 ||
    'Before the event, Sambat aligns the cue sheet and music handoffs with the planner and resident DJ. On the night, he keeps announcements clear and moves the room between key moments without interrupting the programme.';

  return (
    <main style={{ background: '#070709', minHeight: '100vh', color: '#fff' }}>
      <Navigation />

      <section className="section-padding" style={{ paddingTop: '9rem' }} data-rope-tag="About Portrait">
        <div className="container">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '5rem',
              alignItems: 'center',
            }}
          >
            <Reveal>
              <div style={{ position: 'relative' }}>
                <img
                  src={portrait}
                  alt="DJ Sambat in Action"
                  style={{
                    width: '100%',
                    aspectRatio: '4 / 5',
                    objectFit: 'cover',
                    borderRadius: '24px',
                    boxShadow: '0 0 50px rgba(0,0,0,0.55)',
                    background: '#090808',
                    objectPosition: 'center',
                  }}
                />
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: '24px',
                    background:
                      'linear-gradient(180deg, rgba(9,8,8,.08), rgba(9,8,8,.18) 45%, rgba(9,8,8,.82)), radial-gradient(ellipse at center, transparent 35%, rgba(9,8,8,.58) 100%)',
                    pointerEvents: 'none',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    bottom: '-20px',
                    right: '-12px',
                    background: 'var(--accent-blue)',
                    color: '#fff',
                    padding: '1.25rem 1.75rem',
                    borderRadius: '16px',
                    fontWeight: 900,
                    fontSize: '1.2rem',
                    boxShadow: 'var(--glow-blue)',
                  }}
                >
                  LIVE EVENT MC &amp; DJ
                </div>
              </div>
            </Reveal>

            <Reveal delay={120}>
              <div>
                <div className="badge-live" style={{ marginBottom: '1rem' }}>
                  <span className="pulse-dot" />
                  <span>LIVE MC &amp; CROWD-CONTROL HYPEMAN</span>
                </div>
                <h1
                  style={{
                    fontSize: 'clamp(2.5rem, 5.5vw, 4.2rem)',
                    fontWeight: 900,
                    lineHeight: 1,
                    marginBottom: '1.5rem',
                  }}
                >
                  {heading}
                </h1>
                <p style={{ fontSize: '1.12rem', color: '#ccc', lineHeight: 1.8, marginBottom: '1.5rem' }}>
                  {bio1}
                </p>
                <p style={{ color: '#888', lineHeight: 1.8, marginBottom: '2.5rem' }}>{bio2}</p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
                  <div className="glass-card" style={{ padding: '1.5rem' }}>
                    <h4 style={{ color: 'var(--accent-gold)', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
                      HOW SAMBAT WORKS
                    </h4>
                    <p style={{ fontSize: '0.85rem', color: '#bbb' }}>
                      MC and crowd-control host alongside your resident DJ, or a full DJ and sound setup by request.
                    </p>
                  </div>
                  <div className="glass-card" style={{ padding: '1.5rem' }}>
                    <h4 style={{ color: 'var(--accent-gold)', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
                      EVENT FORMATS
                    </h4>
                    <p style={{ fontSize: '0.85rem', color: '#bbb' }}>
                      Wedding receptions, club peak-hour sets, private celebrations, concerts and corporate stages.
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                  <Link href="/booking" className="btn-primary">
                    BOOK SAMBAT FOR YOUR EVENT
                  </Link>
                  <Link href="/experiences" className="btn-secondary">
                    WATCH LIVE FOOTAGE
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section-padding" style={{ background: '#0a0a0f', borderTop: '1px solid rgba(255,255,255,0.06)' }} data-rope-tag="Why Clients Choose Sambat">
        <div className="container">
          <Reveal>
            <div style={{ textAlign: 'center', marginBottom: '4rem' }}>
              <h2 style={{ fontSize: 'clamp(2rem, 5vw, 3.5rem)', fontWeight: 900, marginBottom: '0.8rem' }}>
                WHY CLIENTS CHOOSE <span className="neon-text-gold">SAMBAT</span>
              </h2>
              <p style={{ color: '#888', maxWidth: '600px', margin: '0 auto' }}>
                The standard for professional event hosting and unmatched stage charisma.
              </p>
            </div>
          </Reveal>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem' }}>
            {[
              {
                title: 'Electric Stage Presence',
                desc: 'Commanding the microphone with infectious energy that engages every corner of the room from start to finish.',
              },
              {
                title: 'Versatile Formats',
                desc: 'Effortlessly transitioning between high-society black-tie galas, opulent traditional weddings, and raw festival crowds.',
              },
              {
                title: 'Rider & Tech Synergy',
                desc: 'Professional coordination with event planners, sound engineers, and resident DJs for seamless timing and execution.',
              },
            ].map((card, i) => (
              <Reveal key={i} delay={i * 90}>
                <div className="glass-card" style={{ padding: '2.5rem', borderTop: '3px solid var(--accent-blue)', height: '100%' }}>
                  <h3 style={{ marginBottom: '1rem', color: '#fff', fontSize: '1.25rem' }}>{card.title}</h3>
                  <p style={{ color: '#aaa', lineHeight: 1.7, fontSize: '0.95rem' }}>{card.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
