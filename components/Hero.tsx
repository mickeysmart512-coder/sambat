'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type HeroMedia = { title?: string; subtitle?: string; media_type?: string; media_url?: string; poster_url?: string };

export default function Hero() {
  const [heroMedia, setHeroMedia] = useState<HeroMedia | null>(null);
  const [content, setContent] = useState<Record<string, string>>({});

  useEffect(() => {
    Promise.all([
      fetch('/api/media?page=home&section=hero').then((res) => (res.ok ? res.json() : [])),
      fetch('/api/site-content').then((res) => (res.ok ? res.json() : ({} as Record<string, string>))),
    ])
      .then(([rows, siteContent]: [HeroMedia[], Record<string, string>]) => {
        setHeroMedia(Array.isArray(rows) ? rows[0] || null : null);
        if (siteContent && typeof siteContent === 'object') setContent(siteContent);
      })
      .catch(() => {});
  }, []);

  const title = heroMedia?.title || content.hero_title || 'DJ SAMBAT';
  const subtitle = heroMedia?.subtitle || content.hero_subtitle || 'LIVE MC & DJ';
  const eyebrow = content.hero_eyebrow || 'LAGOS · NIGERIA · AVAILABLE NATIONWIDE';
  const copy =
    content.hero_copy ||
    'Live MC, crowd-control hypeman & set curator — commanding the mic alongside your resident DJ or delivering full DJ + sound sets for weddings, clubs and corporate stages.';
  const marquee =
    content.hero_marquee ||
    'WEDDING RECEPTIONS · CLUB PEAK HOURS · PRIVATE CELEBRATIONS · CORPORATE STAGES · ';
  const image = heroMedia?.media_type === 'image' ? heroMedia?.media_url : null;
  const video = heroMedia?.media_type === 'video' ? heroMedia?.media_url : null;

  return (
    <section className="editorial-hero" data-rope-tag="Hero">
      {video ? (
        <video
          src={video}
          poster={heroMedia?.poster_url || '/images/sambat-stage-hero.jpg'}
          autoPlay
          muted
          loop
          playsInline
          className="hero-image"
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        <div
          className="hero-image"
          style={
            image
              ? {
                  backgroundImage: `linear-gradient(0deg,#070709 2%,rgba(7,7,9,.2) 65%),url('${image}')`,
                  backgroundPosition: 'center',
                  backgroundSize: 'cover',
                }
              : undefined
          }
        />
      )}
      <div className="hero-grain" />
      <div className="hero-content">
        <p className="hero-eyebrow">{eyebrow}</p>
        <h1>
          <span className="glitch-title" data-text={title}>
            {title}
          </span>
          <span>{subtitle}</span>
        </h1>
        <p className="hero-copy">{copy}</p>
        <div className="hero-actions">
          <Link href="/booking" className="btn-primary">
            <span className="desktop-cta-label">Book for Event</span><span className="mobile-cta-label">Book Event</span>
          </Link>
          <Link href="/tour" className="btn-secondary">
            <span className="desktop-cta-label">Get Show Tickets</span><span className="mobile-cta-label">Get Tickets</span>
          </Link>
        </div>
      </div>
      <div className="hero-marquee">
        <span>{marquee}</span>
      </div>
    </section>
  );
}
