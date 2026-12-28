'use client';
import Navigation from '@/components/Navigation';
import Gallery from '@/components/Gallery';
import Footer from '@/components/Footer';
import PackageCards from '@/components/PackageCards';

export default function ExperiencesPage() {
  return <main style={{ background: '#090808', minHeight: '100vh', color: '#fff' }}>
    <Navigation />
    <div style={{ paddingTop: '6rem' }}><Gallery /></div>
    <section className="section-padding" style={{ background: '#141110' }} data-rope-tag="Performance Packages">
      <div className="container">
        <header style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <div className="badge-live" style={{ marginBottom: '1rem' }}>PERFORMANCE PACKAGES</div>
          <h1 style={{ fontSize: 'clamp(2.2rem, 5vw, 3.8rem)' }}>BOOK AN <span className="text-gradient">EVENT SETUP</span></h1>
          <p style={{ color: '#bbb', maxWidth: 680, margin: '1rem auto', lineHeight: 1.7 }}>Choose MC and crowd-control hosting alongside your resident DJ, or request a full DJ and sound setup.</p>
        </header>
        <PackageCards />
      </div>
    </section>
    <Footer />
  </main>;
}
