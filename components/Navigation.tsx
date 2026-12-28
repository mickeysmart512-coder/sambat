'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useState, useEffect } from 'react';
import { CalendarCheck, Disc3, Home, Layers, Ticket, User, Menu, X } from 'lucide-react';

const links = [
  { href: '/', label: 'Home', Icon: Home },
  { href: '/experiences', label: 'Packages', Icon: Layers },
  { href: '/music', label: 'Mixes', Icon: Disc3 },
  { href: '/tour', label: 'Tickets', Icon: Ticket },
];

function NavigationContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isMobile, setIsMobile] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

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
          <Link href={linkWithQuery('/about')} className={pathname === '/about' ? 'desktop-link active' : 'desktop-link'}><User size={16} aria-hidden="true" />About</Link>
          <Link href={linkWithQuery('/my-access')} className={pathname === '/my-access' ? 'desktop-link active' : 'desktop-link'}><Ticket size={16} aria-hidden="true" />My Access</Link>
        </nav>
        <button type="button" className="mobile-menu-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
        <Link href="/booking" className="header-book">
          <CalendarCheck size={isMobile ? 15 : 17} aria-hidden="true" />
          {isMobile ? 'Book' : 'Book Now'}
        </Link>
      </header>
      {isMobile && menuOpen && <nav className="mobile-menu" aria-label="More navigation">
        <Link href={linkWithQuery('/about')} onClick={() => setMenuOpen(false)}><User size={17}/> About</Link>
        <Link href={linkWithQuery('/my-access')} onClick={() => setMenuOpen(false)}><Ticket size={17}/> My Access</Link>
      </nav>}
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

export default function Navigation() {
  return <Suspense fallback={null}><NavigationContent /></Suspense>;
}
