import PackageCards from '@/components/PackageCards';

export default function Services() {
  return <section id="services" className="section-padding" style={{ background: 'linear-gradient(to bottom, #090808 0%, #141110 100%)' }} data-rope-tag="Event Packages">
    <div className="container">
      <header style={{ textAlign: 'center', marginBottom: '3rem' }}>
        <div className="badge-live" style={{ marginBottom: '1rem', color: '#FCBF49' }}>EVENT PACKAGES</div>
        <h2 style={{ fontSize: 'clamp(2.2rem, 5vw, 3.8rem)', marginBottom: '1rem' }}>PICK THE RIGHT <span className="text-gradient">SETUP</span></h2>
        <p style={{ color: '#bbb', maxWidth: 680, margin: '0 auto', lineHeight: 1.7 }}>Book Sambat as MC and crowd-control hypeman alongside your resident DJ, or request a full DJ and sound setup.</p>
      </header>
      <PackageCards />
    </div>
  </section>;
}
