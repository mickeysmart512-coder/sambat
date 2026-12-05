import Link from 'next/link';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';

export default function AuthCodeErrorPage() {
  return (
    <main style={{ minHeight: '100vh', background: '#090808', color: '#fff', display: 'flex', flexDirection: 'column' }}>
      <Navigation />
      <section style={{ flex: 1, display: 'grid', placeItems: 'center', padding: '6rem 1.5rem' }}>
        <div className="glass-card" style={{ maxWidth: 480, padding: '2.5rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.75rem' }}>Verification Link Expired</h1>
          <p style={{ color: '#9C948E', marginBottom: '1.75rem', lineHeight: 1.6 }}>
            This sign-in confirmation link is invalid or has already been used. Please request a fresh sign-in from the login page.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link href="/auth" className="btn-primary">
              Go to Sign In
            </Link>
            <Link href="/" className="btn-secondary">
              Back Home
            </Link>
          </div>
        </div>
      </section>
      <Footer />
    </main>
  );
}
