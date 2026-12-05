import type { Metadata } from 'next';
import Navigation from '@/components/Navigation';
import Gallery from '@/components/Gallery';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Live Gallery | DJ Sambat',
  description: 'Watch DJ Sambat bring crowds to life in vertical and landscape live highlights.',
  openGraph: { title: 'Live Gallery | DJ Sambat', description: 'Watch DJ Sambat bring crowds to life in live highlights.', url: '/gallery', siteName: 'DJ Sambat', images: ['/og-cover.jpg'], type: 'website' },
  twitter: { card: 'summary_large_image', title: 'Live Gallery | DJ Sambat', description: 'Watch DJ Sambat bring crowds to life in live highlights.', images: ['/og-cover.jpg'] },
};

export default function GalleryPage() { return <main><Navigation /><div style={{ paddingTop: '6rem' }}><Gallery /></div><Footer /></main>; }
