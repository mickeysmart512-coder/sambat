export type MediaSource =
  | { kind: 'youtube'; id: string }
  | { kind: 'audio'; src: string }
  | { kind: 'video'; src: string; poster?: string }
  | { kind: 'preview' };

export type Mix = { id: string; title: string; type: string; duration: string; media: MediaSource };
export type Highlight = { id: string; title: string; orientation: 'portrait' | 'landscape'; media: MediaSource };
export type GalleryItem = { id: string; title: string; orientation: 'portrait' | 'landscape'; src: string; alt: string };

export const mixes: Mix[] = [
  { id: 'afro-amapiano-club-set-vol-1', title: 'Afro & Amapiano Club Set Vol. 1', type: 'Club Set', duration: '45 Mins', media: { kind: 'preview' } },
  { id: 'street-luxury-festival', title: 'Street Luxury Festival Live Experience', type: 'Live Festival', duration: '60 Mins', media: { kind: 'preview' } },
];

// Replace these paths with Sambat's approved footage in public/media when it is supplied.
export const liveHighlights: Highlight[] = [
  { id: 'crowd-hype-portrait', title: 'Crowd Hype — Vertical Cut', orientation: 'portrait', media: { kind: 'video', src: '/media/crowd-hype-vertical.mp4', poster: '/images/sambat-stage-hero.jpg' } },
  { id: 'festival-stage-landscape', title: 'Festival Stage — Wide Cut', orientation: 'landscape', media: { kind: 'video', src: '/media/festival-stage-landscape.mp4', poster: '/images/sambat-stage-hero.jpg' } },
];

export const galleryItems: GalleryItem[] = [
  { id: 'stage-hero', title: 'On Stage', orientation: 'landscape', src: '/images/sambat-stage-hero.jpg', alt: 'DJ Sambat performing on stage' },
  { id: 'crowd-vertical', title: 'Crowd Energy', orientation: 'portrait', src: '/media/crowd-hype-vertical.mp4', alt: 'Crowd responding to DJ Sambat' },
  { id: 'festival-wide', title: 'Festival Moment', orientation: 'landscape', src: '/media/festival-stage-landscape.mp4', alt: 'DJ Sambat at a live festival' },
];
