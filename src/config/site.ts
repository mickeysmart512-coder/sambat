export const SITE_CONFIG = {
  whatsappNumber: '2347018294200',
  phoneDisplay: '+234 701 829 4200',
  bookingEmail: 'bookings@djsambat.com',
  socials: {
    instagram: { handle: '@dj.sambat', url: 'https://www.instagram.com/dj.sambat?gwpx=MWhnNWRneWZzdDhpOA==' },
    tiktok: { handle: '@djsambat', url: 'https://www.tiktok.com/@djsambat?_r=1&_d=f1ceaha8a096c8&sec_uid=MS4wLjABAAAAp02pg2i1uPvudgowl_SDtWPC-94mgZzNV3wqcC0-UxtrwDbSWWUN5YiFoUNaB25V&share_author_id=6872893238632023041&sharer_language=en&source=h5_m&u_code=ebh2k1feh02h1f&timestamp=1796311446&user_id=7313886709388280838&sec_user_id=MS4wLjABAAAAKJGM9kM9cCxGIY5rVrRgi8tY9GQ3MgrOuoMv-SuBSQ3P-sqw6i8YiD2e1Fv7_O0A&item_author_type=2&utm_source=copy&utm_campaign=client_share&utm_medium=android&share_iid=7685323864415602450&share_link_id=65ac9bf6-1274-43b2-8e5f-a6475ed7d38f&share_app_id=1233&ugbiz_name=ACCOUNT&ug_btm=b6880%2Cb5836&social_share_type=5&share_enter_from=others_homepage&item_author_type=2&enable_checksum=1' },
    youtube: { handle: 'DJ Sambat', url: 'https://www.youtube.com/@djsambat' },
  },
  showStartingPrices: true,
  metrics: {
    eventsPerformed: null as number | null,
    yearsActive: null as number | null,
    statesServed: null as number | null,
  },
  positioning: 'Live MC, crowd-control hypeman and set curator for weddings, clubs and corporate stages.',
  travelTerms: 'Lagos & Abuja metro covered; nationwide & international travel quoted at cost.',
  packages: [
    {
      id: 'club', name: 'Club & Nightlife', subtitle: 'Resident DJ peak-hour support', badge: 'PEAK HOUR', startingPrice: 100000,
      description: 'Peak-hour crowd hype and MC hosting segments for club nights and private parties.',
      features: ['Peak-hour crowd hype & MC hosting segments', 'Pre-event music & cue sheet alignment with resident DJ', 'Wireless handheld mic & stage monitor check'],
    },
    {
      id: 'wedding', name: 'Weddings & Receptions', subtitle: 'Reception hosting and cue coordination', badge: 'WEDDINGS', startingPrice: 150000,
      description: 'Clear hosting for entrances, key moments and a busy wedding reception.',
      features: ['Bridal party and grand entrance announcements', 'Reception run-of-show and cue alignment with planner and DJ', 'Wireless handheld mic & stage monitor check'],
    },
    {
      id: 'corporate', name: 'Concerts & Corporate', subtitle: 'Stage hosting and audience transitions', badge: 'STAGE HOSTING', startingPrice: 200000,
      description: 'Presenter handoffs, sponsor mentions and audience transitions for corporate stages and concerts.',
      features: ['Host introductions, sponsor reads & presenter handoffs', 'Pre-event script and cue sheet review', 'Wireless handheld mic & stage monitor check'],
    },
    {
      id: 'birthday', name: 'Birthday / Private VIP', subtitle: 'Personal celebrations and private events', badge: 'PRIVATE EVENTS', startingPrice: 50000,
      description: 'Personalized hosting and crowd engagement for birthdays and private celebrations.',
      features: ['Guest-of-honour and birthday moment announcements', 'Music and cue alignment with resident DJ', 'Wireless handheld mic & stage monitor check'],
    },
  ],
} as const;

export function buildWhatsAppUrl(message: string) {
  return `https://wa.me/${SITE_CONFIG.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function formatPackagePrice(price: number) {
  return SITE_CONFIG.showStartingPrices ? `Starting from ₦${price.toLocaleString('en-NG')}` : 'Custom Quote';
}
