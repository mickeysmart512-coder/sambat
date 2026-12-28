'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { SITE_CONFIG, formatPackagePrice } from '@/src/config/site';
import Reveal from '@/components/Reveal';

const accents = ['#E63918', '#FCBF49', '#F77F00', '#E63918'];

export default function PackageCards() {
  const [settings, setSettings] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch('/api/settings')
      .then((res) => (res.ok ? res.json() : ({} as Record<string, string>)))
      .then((data: Record<string, string>) => {
        if (data && typeof data === 'object') setSettings(data);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="package-grid">
      {SITE_CONFIG.packages.map((pkg, index) => {
        const livePrice = Number(settings[`price_${pkg.id}`] || pkg.startingPrice);
        return (
          <Reveal key={pkg.id} delay={index * 80}>
            <article
              className="glass-card package-card"
              style={{ borderTop: `3px solid ${accents[index]}`, height: '100%' }}
            >
              <span className="package-badge" style={{ color: accents[index] }}>
                {pkg.badge}
              </span>
              {pkg.id.toLowerCase().includes('wedding') && <span className="popular-badge">Most Popular</span>}
              <h3>{pkg.name}</h3>
              <p className="package-subtitle">{pkg.subtitle}</p>
              <p className="package-price">{formatPackagePrice(livePrice)}</p>
              <p className="package-description">{pkg.description}</p>
              <ul>
                {pkg.features.map((feature) => (
                  <li key={feature}>
                    <Check size={16} aria-hidden="true" />
                    {feature}
                  </li>
                ))}
              </ul>
              <p className="package-travel">{SITE_CONFIG.travelTerms}</p>
              <Link href={`/booking?eventType=${pkg.id}`} className="btn-primary package-cta">
                Book for Event
              </Link>
            </article>
          </Reveal>
        );
      })}
    </div>
  );
}
