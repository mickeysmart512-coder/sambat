'use client';
import { useEffect, useRef, useState } from 'react';
import Reveal from '@/components/Reveal';
import { Volume2, Play, Square, Disc3 } from 'lucide-react';

type MediaItem = {
  id: string;
  title: string;
  subtitle?: string | null;
  caption?: string | null;
  media_url?: string | null;
  poster_url?: string | null;
  media_type: 'image' | 'video' | 'audio' | 'youtube';
  alt_text?: string | null;
};

function getYouTubeEmbedUrl(url: string) {
  if (url.startsWith('youtube:')) {
    return `https://www.youtube-nocookie.com/embed/${url.replace('youtube:', '')}`;
  }
  const match = url.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
  return match ? `https://www.youtube-nocookie.com/embed/${match[1]}` : url;
}

export default function MusicPlayer() {
  const [mixes, setMixes] = useState<MediaItem[]>([]);
  const [drops, setDrops] = useState<MediaItem[]>([]);
  const [playingDropId, setPlayingDropId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/media?page=music&section=mixes').then((res) => (res.ok ? res.json() : [])),
      fetch('/api/media?page=music&section=drops').then((res) => (res.ok ? res.json() : [])),
    ])
      .then(([mixRows, dropRows]) => {
        setMixes(Array.isArray(mixRows) ? mixRows : []);
        setDrops(Array.isArray(dropRows) ? dropRows : []);
      })
      .finally(() => setLoaded(true));

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const toggleDropAudio = (drop: MediaItem) => {
    if (!drop.media_url) return;

    if (playingDropId === drop.id && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPlayingDropId(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
    }

    const audio = new Audio(drop.media_url);
    audioRef.current = audio;
    setPlayingDropId(drop.id);
    audio.onended = () => setPlayingDropId(null);
    audio.onerror = () => setPlayingDropId(null);
    audio.play().catch(() => setPlayingDropId(null));
  };

  return (
    <section id="music" className="section-padding ambient-stage">
      <div className="container">
        <Reveal>
          <div style={{ textAlign: 'center', marginBottom: '4rem' }}>
            <h2
              style={{
                fontSize: 'clamp(2rem, 5vw, 3.5rem)',
                fontWeight: 900,
                marginBottom: '1rem',
              }}
            >
              LATEST <span className="neon-text-gold">SETS &amp; MIXES</span>
            </h2>
            <p style={{ color: '#888' }}>
              Listen to DJ Sambat&apos;s club sets, live recordings, and signature vocal drops.
            </p>
          </div>
        </Reveal>

        {!loaded ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#888' }}>Loading sets &amp; mixes…</div>
        ) : mixes.length === 0 ? (
          <div className="glass-card" style={{ padding: '3rem', textAlign: 'center', marginBottom: '4rem' }}>
            <Disc3 size={36} color="#FCBF49" style={{ margin: '0 auto 0.75rem' }} />
            <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>New Mixes Dropping Soon</h3>
            <p style={{ color: '#9C948E', maxWidth: 480, margin: '0 auto' }}>
              Live recorded sets uploaded in Studio Sambat HQ appear right here for instant streaming.
            </p>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
              gap: '2.5rem',
              marginBottom: '5rem',
            }}
          >
            {mixes.map((mix, i) => (
              <Reveal key={mix.id} delay={i * 90}>
                <div className="glass-card" style={{ padding: '1rem' }}>
                  <div
                    style={{
                      position: 'relative',
                      paddingBottom: '56.25%',
                      height: 0,
                      borderRadius: '12px',
                      overflow: 'hidden',
                      background: '#111',
                    }}
                  >
                    {mix.media_type === 'youtube' && mix.media_url ? (
                      <iframe
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          height: '100%',
                          border: 'none',
                        }}
                        src={getYouTubeEmbedUrl(mix.media_url)}
                        title={mix.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : mix.media_type === 'audio' && mix.media_url ? (
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'center',
                          alignItems: 'center',
                          padding: '1.5rem',
                          background: mix.poster_url
                            ? `linear-gradient(rgba(9,8,8,0.65), rgba(9,8,8,0.85)), url('${mix.poster_url}') center/cover`
                            : 'linear-gradient(135deg, #141110 0%, #090808 100%)',
                        }}
                      >
                        <audio controls preload="metadata" src={mix.media_url} style={{ width: '100%' }} />
                      </div>
                    ) : mix.media_type === 'video' && mix.media_url ? (
                      <video
                        controls
                        preload="metadata"
                        poster={mix.poster_url || undefined}
                        src={mix.media_url}
                        style={{
                          position: 'absolute',
                          inset: 0,
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                        }}
                      />
                    ) : mix.media_url ? (
                      <img
                        src={mix.media_url}
                        alt={mix.alt_text || mix.title}
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : null}
                  </div>
                  <div
                    style={{
                      padding: '1.25rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '1rem',
                    }}
                  >
                    <div>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          color: 'var(--accent-gold)',
                          fontWeight: 800,
                          letterSpacing: '0.1em',
                        }}
                      >
                        {mix.subtitle || 'LIVE SET'}
                      </span>
                      <h3 style={{ fontSize: '1.1rem', marginTop: '0.3rem', fontWeight: 800 }}>
                        {mix.title}
                      </h3>
                    </div>
                    {mix.caption && (
                      <span style={{ fontSize: '0.75rem', color: '#9C948E', fontWeight: 700 }}>
                        {mix.caption}
                      </span>
                    )}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        )}

        {/* Hype Soundboard — Plays Real Uploaded Audio Clips */}
        {drops.length > 0 && (
          <Reveal>
            <div className="glass-card" style={{ padding: '3rem' }}>
              <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                <h3 style={{ fontSize: '1.8rem', fontWeight: 900, marginBottom: '0.5rem' }}>
                  OFFICIAL <span className="neon-text-blue">HYPE SOUNDBOARD</span>
                </h3>
                <p style={{ color: '#888', fontSize: '0.9rem' }}>
                  Tap any soundbite below to hear DJ Sambat&apos;s real recorded crowd drops.
                </p>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '1.5rem',
                }}
              >
                {drops.map((drop) => {
                  const isPlaying = playingDropId === drop.id;
                  return (
                    <button
                      type="button"
                      key={drop.id}
                      onClick={() => toggleDropAudio(drop)}
                      style={{
                        background: isPlaying ? 'rgba(230, 57, 24, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                        border: isPlaying
                          ? '1px solid var(--accent-blue)'
                          : '1px solid var(--glass-border)',
                        padding: '1.5rem',
                        borderRadius: '16px',
                        color: '#fff',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                        boxShadow: isPlaying ? '0 0 25px rgba(230, 57, 24, 0.35)' : 'none',
                        transform: isPlaying ? 'scale(1.02)' : 'scale(1)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: '0.8rem',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '0.7rem',
                            color: 'var(--accent-gold)',
                            fontWeight: 800,
                          }}
                        >
                          {drop.subtitle || 'HYPE DROP'}
                        </span>
                        {isPlaying ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#E63918' }}>
                            <Volume2 size={16} /> <Square size={12} />
                          </span>
                        ) : (
                          <Play size={16} color="#FCBF49" />
                        )}
                      </div>
                      <h4 style={{ fontSize: '1rem', fontWeight: 900, letterSpacing: '0.5px' }}>
                        {drop.title}
                      </h4>
                    </button>
                  );
                })}
              </div>
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}
