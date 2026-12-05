'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import { CalendarCheck, Disc3, Home, Layers, Ticket, User } from 'lucide-react';

const links = [
  { href: '/', label: 'Home', Icon: Home },
  { href: '/about', label: 'About', Icon: User },
  { href: '/experiences', label: 'Packages', Icon: Layers },
  { href: '/music', label: 'Mixes', Icon: Disc3 },
  { href: '/tour', label: 'Tickets', Icon: Ticket },
  { href: '/my-access', label: 'My Access', Icon: User },
];

export default function Navigation() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isMobile, setIsMobile] = useState(true);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const query = searchParams.toString();
  const linkWithQuery = (href: string) => (query ? `${href}?${query}` : href);

  return (
    <>
      <header className="site-header">
        <Link href="/" className="wordmark">
          DJ <i>SAMBAT</i>
        </Link>
        {!isMobile && (
          <div className="availability">
            <span />
            2026/27 BOOKINGS OPEN
          </div>
        )}
        <nav className="desktop-nav" aria-label="Primary navigation">
          {links.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={linkWithQuery(href)}
              className={pathname === href ? 'desktop-link active' : 'desktop-link'}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <Link href="/booking" className="header-book">
          <CalendarCheck size={isMobile ? 15 : 17} aria-hidden="true" />
          {isMobile ? 'Book' : 'Book Now'}
        </Link>
      </header>
      {isMobile && (
        <nav className="bottom-dock" aria-label="Primary navigation">
          {links.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={linkWithQuery(href)}
              className={pathname === href ? 'dock-tab active' : 'dock-tab'}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
          <Link href="/booking" className="dock-book">
            <CalendarCheck size={18} aria-hidden="true" />
            <span>Book</span>
          </Link>
        </nav>
      )}
    </>
  );
}
