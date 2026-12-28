import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'My Access | DJ Sambat', description: 'Find your DJ Sambat bookings and official tickets.' };

export default function MyAccessLayout({ children }: { children: React.ReactNode }) {
  return children;
}
