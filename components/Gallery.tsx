'use client';

import { useEffect, useState } from 'react';
import Reveal from '@/components/Reveal';

type MediaRow = {
  id: string;
  title: string;
  subtitle?: string | null;
  caption?: string | null;
  media_url?: string | null;
  poster_url?: string | null;
  media_type: 'image' | 'video' | 'youtube' | 'audio';
  orientation: 'portrait' | 'landscape';
  alt_text?: string | null;
};

function getYouTubeEmbedUrl(url: string) {
  if (url.startsWith('youtube:')) {
    return `https://www.youtube-nocookie.com/embed/${url.replace('youtube:', '')}`;
  }
  const match = url.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
  return match ? `https://www.youtube-nocookie.com/embed/${match[1]}` : url;
}

export default function Gallery() {
  const [highlights, setHighlights] = useState<MediaRow[]>([]);
  const [gallery, setGallery] = useState<MediaRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/media?page=home&section=highlights').then((res) => (res.ok ? res.json() : [])),
      fetch('/api/media?page=home&section=gallery').then((res) => (res.ok ? res.json() : [])),
    ])
      .then(([highlightRows, galleryRows]) => {
        setHighlights(Array.isArray(highlightRows) ? highlightRows : []);
        setGallery(Array.isArray(galleryRows) ? galleryRows : []);
      })
      .finally(() => setLoaded(true));
  }, []);

  if (loaded && highlights.length === 0 && gallery.length === 0) {
    return null;
  }

  return (
    <section id="gallery" className="section-padding" style={{ background: '#050505' }} data-rope-tag="Live Highlights">
      <div className="container">
        <Reveal>
          <header style={{ textAlign: 'center', marginBottom: '3rem' }}>
            <h2 style={{ fontSize: 'clamp(2rem, 5vw, 3.5rem)', fontWeight: 900 }}>
              LIVE <span className="neon-text-pink">HIGHLIGHTS</span>
            </h2>
            <p style={{ color: '#888' }}>Footage and stage moments from DJ Sambat&apos;s live shows.</p>
          </header>
        </Reveal>

        {highlights.length > 0 && (
          <div className="media-grid">
            {highlights.map((item, idx) => (
              <Reveal key={item.id} delay={idx * 80}>
                <article className={`media-card ${item.orientation}`}>
                  {item.media_type === 'video' && item.media_url ? (
                    <video
                      src={item.media_url}
                      poster={item.poster_url || undefined}
                      muted
                      autoPlay
                      loop
                      playsInline
                      controls
                      preload="metadata"
                      aria-label={item.title}
                    />
                  ) : item.media_type === 'youtube' && item.media_url ? (
                    <iframe
                      src={getYouTubeEmbedUrl(item.media_url)}
                      title={item.title}
                      style={{ width: '100%', aspectRatio: '16/9', border: 0 }}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : item.media_url ? (
                    <img
                      src={item.media_url}
                      alt={item.alt_text || item.title}
                      style={{ width: '100%', display: 'block', objectFit: 'cover' }}
                    />
                  ) : null}
                  <h3>{item.title}</h3>
                  {(item.subtitle || item.caption) && (
                    <small>{item.caption || item.subtitle}</small>
                  )}
                </article>
              </Reveal>
            ))}
          </div>
        )}

        {gallery.length > 0 && (
          <div className="gallery-stills" aria-label="Gallery">
            {gallery.map((item, idx) => (
              <Reveal key={item.id} delay={idx * 70}>
                <figure className={`gallery-item ${item.orientation}`}>
                  {item.media_type === 'video' && item.media_url ? (
                    <video src={item.media_url} poster={item.poster_url || undefined} muted autoPlay loop playsInline />
                  ) : item.media_url ? (
                    <img src={item.media_url} alt={item.alt_text || item.title} />
                  ) : null}
                  <figcaption>{item.title}</figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
