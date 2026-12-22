import type { Metadata } from 'next';
import BookingPage from '@/components/route-pages/booking';
export const metadata: Metadata = { title: 'Book DJ Sambat', description: 'Request availability and a quote for DJ Sambat at your event.', openGraph: { title: 'Book DJ Sambat', description: 'Request availability and a quote for DJ Sambat at your event.', url: '/book', siteName: 'DJ Sambat', images: ['/og-cover.jpg'], type: 'website' }, twitter: { card: 'summary_large_image', title: 'Book DJ Sambat', description: 'Request availability and a quote for DJ Sambat at your event.', images: ['/og-cover.jpg'] } };
export default function BookPage() { return <BookingPage />; }
