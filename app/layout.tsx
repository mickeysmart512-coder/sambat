import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Syne, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const syne = Syne({ subsets: ["latin"], variable: "--font-syne" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  metadataBase: new URL('https://djsambat.com'),
  title: 'DJ Sambat | Official Site',
  description: 'Book DJ Sambat for clubs, weddings, festivals and premium events. Explore mixes, live highlights and upcoming shows.',
  openGraph: { title: 'DJ Sambat | Official Site', description: 'Book DJ Sambat for clubs, weddings, festivals and premium events.', url: '/', siteName: 'DJ Sambat', images: ['/og-cover.jpg'], type: 'website' },
  twitter: { card: 'summary_large_image', title: 'DJ Sambat | Official Site', description: 'Book DJ Sambat for clubs, weddings, festivals and premium events.', images: ['/og-cover.jpg'] },
};

import Preloader from "@/components/Preloader";
import RopeDJLoader from "@/components/RopeDJLoader";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body className={`${jakarta.variable} ${syne.variable} ${mono.variable}`}>
        <Preloader />
        {children}
        <RopeDJLoader />
      </body>
    </html>
  );
}
