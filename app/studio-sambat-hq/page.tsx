'use client';

import { useState, useEffect } from 'react';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Calendar,
  Globe,
  TicketCheck,
  Image as ImageIcon,
  DollarSign,
  Users,
  Plus,
  Trash2,
  Edit3,
  Upload,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  ScanLine,
  ExternalLink,
} from 'lucide-react';

type TierDraft = {
  id?: string;
  name: string;
  price: number;
  quantity: number;
  description: string;
  imageUrl?: string;
};

const SECTION_TARGETS = [
  { key: 'home:hero', page: 'home', section: 'hero', label: 'Home Hero Banner' },
  { key: 'home:highlights', page: 'home', section: 'highlights', label: 'Live Highlights (Videos / Reels)' },
  { key: 'home:gallery', page: 'home', section: 'gallery', label: 'Live Gallery Stills' },
  { key: 'about:portrait', page: 'about', section: 'portrait', label: 'About Page Portrait' },
  { key: 'music:mixes', page: 'music', section: 'mixes', label: 'Music Sets & Mixes' },
  { key: 'music:drops', page: 'music', section: 'drops', label: 'Hype Soundboard Audio Drops' },
];

const SITE_COPY_FIELDS = [
  { key: 'hero_eyebrow', label: 'Hero Eyebrow Tagline' },
  { key: 'hero_title', label: 'Hero Main Title' },
  { key: 'hero_subtitle', label: 'Hero Subtitle' },
  { key: 'hero_copy', label: 'Hero Intro Description', multiline: true },
  { key: 'hero_marquee', label: 'Hero Scrolling Marquee' },
  { key: 'about_heading', label: 'About Page Main Heading' },
  { key: 'about_bio_1', label: 'About Bio Paragraph 1', multiline: true },
  { key: 'about_bio_2', label: 'About Bio Paragraph 2', multiline: true },
  { key: 'past_venues', label: 'Tour Past Venues List' },
  { key: 'whatsapp_number', label: 'WhatsApp Number (digits w/ country code, e.g. 23480...)' },
  { key: 'phone_display', label: 'Display Phone Number' },
  { key: 'booking_email', label: 'Public Booking Email' },
  { key: 'instagram_url', label: 'Instagram Profile URL' },
  { key: 'tiktok_url', label: 'TikTok Profile URL' },
  { key: 'youtube_url', label: 'YouTube Channel URL' },
];

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);

  const [tours, setTours] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [statePrices, setStatePrices] = useState<any[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [mediaAssets, setMediaAssets] = useState<any[]>([]);
  const [siteContent, setSiteContent] = useState<Record<string, string>>({});
  const [waitlist, setWaitlist] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [customCodes, setCustomCodes] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [paymentSearch, setPaymentSearch] = useState('');
  const [blockedDates, setBlockedDates] = useState<any[]>([]);
  const [newBlockedDate, setNewBlockedDate] = useState({ date: '', reason: '' });
  const [platformSettings, setPlatformSettings] = useState<any>({});
  const [otpModal, setOtpModal] = useState<{ paymentId: string; reference: string } | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpNote, setOtpNote] = useState('');

  const [activeTab, setActiveTab] = useState<
    'overview' | 'bookings' | 'tours' | 'events' | 'payments' | 'orders' | 'media' | 'pricing' | 'waitlist'
  >('overview');
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Bookings filter
  const [bookingFilter, setBookingFilter] = useState('ALL');

  // Tour Editor State
  const [editingTourId, setEditingTourId] = useState<string | null>(null);
  const [tourForm, setTourForm] = useState({
    date: '',
    city: '',
    venue: '',
    status: 'TICKETS',
    ticketingEnabled: true,
    ticketMode: 'PLATFORM_DEFAULT' as 'PLATFORM_DEFAULT' | 'EVENT_TICKET',
    ticketImageUrl: '',
    currency: 'NGN',
    perOrderLimit: 6,
  });
  const [tourTiers, setTourTiers] = useState<TierDraft[]>([
    { name: 'Regular Pass', price: 10000, quantity: 150, description: 'General admission entry', imageUrl: '' },
    { name: 'VIP Experience', price: 25000, quantity: 50, description: 'VIP lounge & priority access', imageUrl: '' },
  ]);
  const [uploadingTicketArt, setUploadingTicketArt] = useState(false);

  // Gate Check-in & Order filter
  const [scanCode, setScanCode] = useState('');
  const [scannedTicket, setScannedTicket] = useState<any>(null);
  const [scanBusy, setScanBusy] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');

  // Media CMS State
  const [mediaEditingId, setMediaEditingId] = useState<string | null>(null);
  const [mediaForm, setMediaForm] = useState({
    target: 'home:gallery',
    title: '',
    subtitle: '',
    caption: '',
    mediaUrl: '',
    storagePath: '',
    posterUrl: '',
    mediaType: 'image' as 'image' | 'video' | 'audio' | 'youtube',
    orientation: 'landscape' as 'landscape' | 'portrait',
    altText: '',
    isActive: true,
    sortOrder: 0,
  });
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // Pricing & Negotiation State
  const [newStatePrice, setNewStatePrice] = useState({ stateName: '', price: '' });
  const [negotiationPrice, setNegotiationPrice] = useState('');
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [codeExpiry, setCodeExpiry] = useState<'24h' | '48h' | '7d'>('24h');
  const [revealedCode, setRevealedCode] = useState<any>(null);
  const [savingCopy, setSavingCopy] = useState(false);

  const notify = (type: 'ok' | 'err', text: string) => {
    setStatusBanner({ type, text });
    setTimeout(() => setStatusBanner(null), 5000);
  };

  useEffect(() => {
    fetchAllData().finally(() => setLoading(false));
  }, []);

  const fetchAllData = async () => {
    const [
      toursRes,
      bookingsRes,
      ordersRes,
      ticketsRes,
      settingsRes,
      statePricesRes,
      mediaRes,
      contentRes,
      waitlistRes,
      eventsRes,
      codesRes,
      paymentsRes,
      blockedRes,
      platformRes,
    ] = await Promise.all([
      fetch('/api/tours'),
      fetch('/api/bookings'),
      fetch('/api/orders'),
      fetch('/api/tickets'),
      fetch('/api/settings'),
      fetch('/api/state-prices'),
      fetch('/api/media?admin=1'),
      fetch('/api/site-content'),
      fetch('/api/waitlist'),
      fetch('/api/events'),
      fetch('/api/custom-codes'),
      fetch('/api/admin/payments'),
      fetch('/api/blocked-dates'),
      fetch('/api/platform-settings'),
    ]);

    const [
      toursData,
      bookingsData,
      ordersData,
      ticketsData,
      settingsData,
      statePricesData,
      mediaData,
      contentData,
      waitlistData,
      eventsData,
      codesData,
      paymentsData,
      blockedDatesData,
      platformSettingsData,
    ] = await Promise.all([
      toursRes.json().catch(() => []),
      bookingsRes.json().catch(() => []),
      ordersRes.json().catch(() => []),
      ticketsRes.json().catch(() => []),
      settingsRes.json().catch(() => ({})),
      statePricesRes.json().catch(() => []),
      mediaRes.json().catch(() => []),
      contentRes.json().catch(() => ({})),
      waitlistRes.json().catch(() => []),
      eventsRes.json().catch(() => []),
      codesRes.json().catch(() => []),
      paymentsRes.json().catch(() => []),
      blockedRes.json().catch(() => []),
      platformRes.json().catch(() => ({})),
    ]);

    setTours(Array.isArray(toursData) ? toursData : []);
    setBookings(Array.isArray(bookingsData) ? bookingsData : []);
    setOrders(Array.isArray(ordersData) ? ordersData : []);
    setTickets(Array.isArray(ticketsData) ? ticketsData : []);
    setSettings(settingsData || {});
    setStatePrices(Array.isArray(statePricesData) ? statePricesData : []);
    setMediaAssets(Array.isArray(mediaData) ? mediaData : []);
    setSiteContent(contentData || {});
    setWaitlist(Array.isArray(waitlistData) ? waitlistData : []);
    setEvents(Array.isArray(eventsData) ? eventsData : []);
    setCustomCodes(Array.isArray(codesData) ? codesData : []);
    setPayments(Array.isArray(paymentsData) ? paymentsData : []);
    setBlockedDates(Array.isArray(blockedDatesData) ? blockedDatesData : []);
    setPlatformSettings(platformSettingsData || {});
  };

  // File upload helper to Supabase Storage
  const uploadToStorage = async (file: File, folder: string) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', folder);
    const res = await fetch('/api/media/upload', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed.');
    return data as { url: string; storagePath: string; mediaType: 'image' | 'video' | 'audio' };
  };

  // --- TOUR & TICKET HANDLERS ---
  const resetTourForm = () => {
    setEditingTourId(null);
    setTourForm({
      date: '',
      city: '',
      venue: '',
      status: 'TICKETS',
      ticketingEnabled: true,
      ticketMode: 'PLATFORM_DEFAULT',
      ticketImageUrl: '',
      currency: 'NGN',
      perOrderLimit: 6,
    });
    const regPrice = Number(settings.default_ticket_regular_price || 10000);
    const vipPrice = Number(settings.default_ticket_vip_price || 25000);
    setTourTiers([
      { name: 'Regular Pass', price: regPrice, quantity: 150, description: 'General admission entry', imageUrl: '' },
      { name: 'VIP Experience', price: vipPrice, quantity: 50, description: 'VIP lounge & priority access', imageUrl: '' },
    ]);
  };

  const handleSaveTour = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/tours', {
        method: editingTourId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingTourId ? { id: editingTourId } : {}),
          ...tourForm,
          ticketTiers: tourTiers,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to save tour.');
      notify('ok', editingTourId ? 'Tour & ticket tiers updated.' : 'New tour show created.');
      resetTourForm();
      fetchAllData();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const handleEditTour = (tour: any) => {
    setEditingTourId(tour.id);
    setTourForm({
      date: tour.date || '',
      city: tour.city || '',
      venue: tour.venue || '',
      status: tour.status || 'TICKETS',
      ticketingEnabled: tour.ticketingEnabled !== false,
      ticketMode: tour.ticketMode === 'EVENT_TICKET' ? 'EVENT_TICKET' : 'PLATFORM_DEFAULT',
      ticketImageUrl: tour.ticketImageUrl || '',
      currency: tour.currency || 'NGN',
      perOrderLimit: Number(tour.perOrderLimit || 6),
    });
    setTourTiers(
      Array.isArray(tour.ticketTiers) && tour.ticketTiers.length > 0
        ? tour.ticketTiers.map((t: any) => ({
            id: t.id,
            name: t.name,
            price: Number(t.price || 0),
            quantity: Number(t.quantity || 0),
            description: t.description || t.perks || '',
            imageUrl: t.imageUrl || '',
          }))
        : [{ name: 'Regular Pass', price: 10000, quantity: 100, description: '', imageUrl: '' }]
    );
  };

  const handleDeleteTour = async (id: string) => {
    if (!confirm('Delete this show date? Tours with existing paid orders cannot be deleted.')) return;
    const res = await fetch('/api/tours', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify('err', data.error || 'Could not delete tour.');
      return;
    }
    notify('ok', 'Tour deleted.');
    fetchAllData();
  };

  // --- GATE CHECK-IN HANDLERS ---
  const handleLookupTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanCode.trim()) return;
    setScanBusy(true);
    setScannedTicket(null);
    try {
      const res = await fetch(`/api/tickets?code=${encodeURIComponent(scanCode.trim().toUpperCase())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ticket code not found.');
      setScannedTicket(data);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setScanBusy(false);
    }
  };

  const handleCheckInTicket = async (ticketCode: string, status: 'CHECKED_IN' | 'CANCELLED') => {
    setScanBusy(true);
    try {
      const res = await fetch('/api/tickets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketCode, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed.');
      setScannedTicket(data);
      notify('ok', `Ticket ${ticketCode} marked as ${status}.`);
      fetchAllData();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Check-in failed.');
    } finally {
      setScanBusy(false);
    }
  };

  // --- MEDIA & SITE CONTENT HANDLERS ---
  const resetMediaForm = () => {
    setMediaEditingId(null);
    setMediaForm({
      target: 'home:gallery',
      title: '',
      subtitle: '',
      caption: '',
      mediaUrl: '',
      storagePath: '',
      posterUrl: '',
      mediaType: 'image',
      orientation: 'landscape',
      altText: '',
      isActive: true,
      sortOrder: 0,
    });
  };

  const handleMediaFileUpload = async (file: File | undefined, slot: 'media' | 'poster') => {
    if (!file) return;
    setUploadingMedia(true);
    try {
      const targetMeta = SECTION_TARGETS.find((t) => t.key === mediaForm.target);
      const folder = targetMeta ? `${targetMeta.page}/${targetMeta.section}` : 'general';
      const uploaded = await uploadToStorage(file, folder);
      setMediaForm((prev) => ({
        ...prev,
        ...(slot === 'media'
          ? {
              mediaUrl: uploaded.url,
              storagePath: uploaded.storagePath,
              mediaType: uploaded.mediaType,
              title: prev.title || file.name.replace(/\.[^.]+$/, ''),
            }
          : { posterUrl: uploaded.url }),
      }));
      notify('ok', 'File uploaded to Supabase Storage.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSaveMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetMeta = SECTION_TARGETS.find((t) => t.key === mediaForm.target) || SECTION_TARGETS[0];
    try {
      const res = await fetch('/api/media', {
        method: mediaEditingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(mediaEditingId ? { id: mediaEditingId } : {}),
          page: targetMeta.page,
          section: targetMeta.section,
          title: mediaForm.title,
          subtitle: mediaForm.subtitle,
          caption: mediaForm.caption,
          mediaUrl: mediaForm.mediaUrl,
          storagePath: mediaForm.storagePath,
          posterUrl: mediaForm.posterUrl,
          mediaType: mediaForm.mediaType,
          orientation: mediaForm.orientation,
          altText: mediaForm.altText,
          isActive: mediaForm.isActive,
          sortOrder: mediaForm.sortOrder,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to save media item.');
      notify('ok', mediaEditingId ? 'Media item updated.' : 'Media item published to live site.');
      resetMediaForm();
      fetchAllData();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const handleEditMedia = (item: any) => {
    setMediaEditingId(item.id);
    setMediaForm({
      target: `${item.page}:${item.section}`,
      title: item.title || '',
      subtitle: item.subtitle || '',
      caption: item.caption || '',
      mediaUrl: item.media_url || '',
      storagePath: item.storage_path || '',
      posterUrl: item.poster_url || '',
      mediaType: item.media_type || 'image',
      orientation: item.orientation || 'landscape',
      altText: item.alt_text || '',
      isActive: item.is_active !== false,
      sortOrder: Number(item.sort_order || 0),
    });
  };

  const handleReorderMedia = async (id: string, direction: 'up' | 'down') => {
    const res = await fetch('/api/media/reorder', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, direction }),
    });
    if (res.ok) fetchAllData();
  };

  const handleDeleteMedia = async (id: string) => {
    if (!confirm('Delete this media item and remove its file from Supabase Storage?')) return;
    const res = await fetch('/api/media', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      notify('ok', 'Media item and storage file deleted.');
      fetchAllData();
    } else {
      notify('err', 'Failed to delete media item.');
    }
  };

  const handleSaveSiteContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCopy(true);
    try {
      const res = await fetch('/api/site-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates: siteContent }),
      });
      if (!res.ok) throw new Error('Unable to save site content.');
      notify('ok', 'Site copy & contact links updated live.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingCopy(false);
    }
  };

  // --- BOOKINGS, SETTINGS & NEGOTIATION HANDLERS ---
  const handleUpdateBookingStatus = async (id: string, status: string) => {
    const res = await fetch('/api/bookings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      notify('ok', `Booking marked as ${status}.`);
      fetchAllData();
    }
  };

  const handleSaveSettingsBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updates: settings }),
    });
    if (res.ok) notify('ok', 'Pricing configuration saved.');
    else notify('err', 'Failed to save pricing configuration.');
  };

  const handleAddStatePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/state-prices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newStatePrice),
    });
    if (res.ok) {
      setNewStatePrice({ stateName: '', price: '' });
      notify('ok', 'State rate saved.');
      fetchAllData();
    }
  };

  const handleDeleteStatePrice = async (id: string) => {
    const res = await fetch('/api/state-prices', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (res.ok) fetchAllData();
  };

  const generateNegotiationCode = async () => {
    const amount = Number(negotiationPrice);
    if (!Number.isFinite(amount) || amount <= 0) {
      notify('err', 'Enter a valid negotiated amount.');
      return;
    }
    const selectedBooking = bookings.find((booking) => booking.id === selectedBookingId);
    const res = await fetch('/api/admin/generate-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customAmount: amount,
        expiry: codeExpiry,
        clientName: selectedBooking?.fullName || '',
        clientPhone: selectedBooking?.phone || '',
        notes: selectedBooking?.reference ? `Booking ${selectedBooking.reference}` : '',
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setRevealedCode(data);
      setNegotiationPrice('');
      notify('ok', `Negotiation code ${data.code} generated.`);
      fetchAllData();
    } else {
      notify('err', data.error || 'Failed to generate negotiation code.');
    }
  };

  const revokeCode = async (id: string) => {
    const res = await fetch('/api/admin/generate-code', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (res.ok) {
      notify('ok', 'Code revoked.');
      fetchAllData();
    } else {
      notify('err', data.error || 'Failed to revoke code.');
    }
  };

  const paidOrders = orders.filter((o) => o.status === 'PAID' || o.status === 'FULFILLED');
  const ticketRevenue = paidOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
  const bookingRevenue = bookings
    .filter((b) => ['CONFIRMED', 'COMPLETED'].includes((b.status || '').toUpperCase()))
    .reduce((sum, b) => sum + Number(b.totalPrice || 0), 0);
  const checkedInCount = tickets.filter((t) => t.status === 'CHECKED_IN').length;
  const filteredBookings =
    bookingFilter === 'ALL'
      ? bookings
      : bookings.filter((b) => (b.status || '').toUpperCase() === bookingFilter);
  const filteredOrders = orders.filter((o) => {
    if (!orderSearch.trim()) return true;
    const q = orderSearch.toLowerCase();
    return (
      o.reference?.toLowerCase().includes(q) ||
      o.buyer_name?.toLowerCase().includes(q) ||
      o.email?.toLowerCase().includes(q)
    );
  });
  const filteredPayments = payments.filter((p) => {
    if (!paymentSearch.trim()) return true;
    const q = paymentSearch.toLowerCase();
    return (
      p.reference?.toLowerCase().includes(q) ||
      p.buyer_name?.toLowerCase().includes(q) ||
      p.email?.toLowerCase().includes(q)
    );
  });

  const navTabs = [
    { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
    { id: 'bookings', label: `Bookings (${bookings.length})`, Icon: Calendar },
    { id: 'tours', label: `Tours & Tickets (${tours.length})`, Icon: Globe },
    { id: 'events', label: `Partner Events (${events.length})`, Icon: Globe },
    { id: 'orders', label: `Orders & Check-In (${tickets.length})`, Icon: TicketCheck },
    { id: 'media', label: `Media & Content (${mediaAssets.length})`, Icon: ImageIcon },
    { id: 'pricing', label: 'Pricing & Codes', Icon: DollarSign },
    { id: 'waitlist', label: `VIP Waitlist (${waitlist.length})`, Icon: Users },
    { id: 'payments', label: `Payments (${payments.length})`, Icon: DollarSign },
  ] as const;

  return (
    <main style={{ minHeight: '100vh', background: '#070709', color: '#F3F0E8' }}>
      {/* Admin Top Bar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 80,
          background: 'rgba(10, 9, 9, 0.92)',
          backdropFilter: 'blur(14px)',
          borderBottom: '1px solid rgba(252, 191, 73, 0.16)',
          padding: '0.85rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <strong style={{ fontSize: '1.05rem', letterSpacing: '0.04em' }}>
            STUDIO <span style={{ color: '#FCBF49' }}>SAMBAT</span> HQ
          </strong>
          <Link
            href="/"
            target="_blank"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.75rem',
              color: '#C8C0B9',
              textDecoration: 'none',
            }}
          >
            View Live Site <ExternalLink size={13} />
          </Link>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav
        style={{
          display: 'flex',
          gap: '0.5rem',
          padding: '0.85rem 1.5rem',
          overflowX: 'auto',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          background: '#0d0c0c',
        }}
      >
        {navTabs.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              type="button"
              key={id}
              onClick={() => setActiveTab(id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.6rem 1.1rem',
                borderRadius: '10px',
                border: active ? '1px solid rgba(252,191,73,0.45)' : '1px solid transparent',
                background: active ? 'rgba(252, 191, 73, 0.14)' : 'rgba(255,255,255,0.03)',
                color: active ? '#FCBF49' : '#C8C0B9',
                fontWeight: 700,
                fontSize: '0.78rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <Icon size={15} />
              {label}
            </button>
          );
        })}
      </nav>

      <div className="container" style={{ padding: '2rem 1.5rem 5rem', maxWidth: 1280 }}>
        {statusBanner && (
          <div
            style={{
              marginBottom: '1.5rem',
              padding: '0.9rem 1.25rem',
              borderRadius: '12px',
              background: statusBanner.type === 'ok' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
              border: `1px solid ${statusBanner.type === 'ok' ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)'}`,
              color: statusBanner.type === 'ok' ? '#6ee7b7' : '#fca5a5',
              fontWeight: 600,
              fontSize: '0.9rem',
            }}
          >
            {statusBanner.text}
          </div>
        )}

        {/* ==================== OVERVIEW TAB ==================== */}
        {activeTab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
              <div className="glass-card" style={{ padding: '1.6rem', borderLeft: '4px solid #FCBF49' }}>
                <div style={metricLabel}>PAYSTACK TICKET REVENUE</div>
                <div style={{ ...metricValue, color: '#FCBF49' }}>₦{ticketRevenue.toLocaleString()}</div>
                <small style={{ color: '#9C948E' }}>{paidOrders.length} paid order(s)</small>
              </div>
              <div className="glass-card" style={{ padding: '1.6rem', borderLeft: '4px solid #E63918' }}>
                <div style={metricLabel}>CONFIRMED BOOKINGS</div>
                <div style={metricValue}>₦{bookingRevenue.toLocaleString()}</div>
                <small style={{ color: '#9C948E' }}>{bookings.length} total inquiries</small>
              </div>
              <div className="glass-card" style={{ padding: '1.6rem', borderLeft: '4px solid #10B981' }}>
                <div style={metricLabel}>GATE CHECK-INS</div>
                <div style={{ ...metricValue, color: '#6ee7b7' }}>
                  {checkedInCount} / {tickets.length}
                </div>
                <small style={{ color: '#9C948E' }}>Issued digital passes</small>
              </div>
              <div className="glass-card" style={{ padding: '1.6rem', borderLeft: '4px solid #F77F00' }}>
                <div style={metricLabel}>VIP WAITLIST LEADS</div>
                <div style={{ ...metricValue, color: '#F77F00' }}>{waitlist.length}</div>
                <small style={{ color: '#9C948E' }}>{mediaAssets.length} active media items</small>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
              <div className="glass-card" style={{ padding: '1.75rem' }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.05rem' }}>RECENT TICKET ORDERS</h3>
                {orders.length === 0 ? (
                  <p style={{ color: '#888' }}>No ticket orders yet.</p>
                ) : (
                  orders.slice(0, 6).map((o) => (
                    <div key={o.id} style={listRowStyle}>
                      <div>
                        <strong>{o.buyer_name}</strong>
                        <div style={{ fontSize: '0.75rem', color: '#9C948E' }}>
                          {o.reference} · {o.tour?.city || 'Show'}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ color: '#FCBF49', fontWeight: 800 }}>₦{Number(o.amount).toLocaleString()}</div>
                        <span style={{ fontSize: '0.7rem', color: o.status === 'PAID' ? '#6ee7b7' : '#fbbf24' }}>
                          {o.status}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="glass-card" style={{ padding: '1.75rem' }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.05rem' }}>RECENT BOOKING REQUESTS</h3>
                {bookings.length === 0 ? (
                  <p style={{ color: '#888' }}>No booking requests yet.</p>
                ) : (
                  bookings.slice(0, 6).map((b) => (
                    <div key={b.id} style={listRowStyle}>
                      <div>
                        <strong>{b.fullName}</strong>
                        <div style={{ fontSize: '0.75rem', color: '#9C948E' }}>
                          {b.eventType} · {b.eventDate} ({b.state})
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ color: '#FCBF49', fontWeight: 800 }}>₦{(b.totalPrice || 0).toLocaleString()}</div>
                        <span style={{ fontSize: '0.7rem', color: b.status === 'CONFIRMED' ? '#6ee7b7' : '#fbbf24' }}>
                          {b.status}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== BOOKINGS TAB ==================== */}
        {activeTab === 'bookings' && (
          <div className="glass-card" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
              <h2 style={{ fontSize: '1.35rem' }}>EVENT BOOKING REQUESTS</h2>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'REJECTED'].map((st) => (
                  <button
                    type="button"
                    key={st}
                    onClick={() => setBookingFilter(st)}
                    className={bookingFilter === st ? 'btn-primary' : 'btn-secondary'}
                    style={{ padding: '0.4rem 0.9rem', fontSize: '0.72rem' }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 820 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    <th style={thStyle}>CLIENT</th>
                    <th style={thStyle}>EVENT</th>
                    <th style={thStyle}>LOCATION &amp; NOTES</th>
                    <th style={thStyle}>QUOTE</th>
                    <th style={thStyle}>STATUS</th>
                    <th style={thStyle}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem', color: '#888' }}>
                        No bookings match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredBookings.map((b) => (
                      <tr key={b.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={tdStyle}>
                          <strong>{b.fullName}</strong>
                          <div style={{ fontSize: '0.78rem', color: '#9C948E' }}>{b.email}</div>
                          {b.phone && <div style={{ fontSize: '0.75rem', color: '#888' }}>{b.phone}</div>}
                        </td>
                        <td style={tdStyle}>
                          <div style={{ textTransform: 'capitalize', fontWeight: 700 }}>{b.eventType}</div>
                          <div style={{ fontSize: '0.78rem', color: '#FCBF49' }}>
                            {b.eventDate} {b.eventTime}
                          </div>
                        </td>
                        <td style={tdStyle}>
                          <div>
                            {b.state} — {b.location}
                          </div>
                          {b.message && <div style={{ fontSize: '0.75rem', color: '#9C948E', marginTop: 4 }}>{b.message}</div>}
                        </td>
                        <td style={tdStyle}>
                          <strong style={{ color: '#FCBF49' }}>₦{(b.totalPrice || 0).toLocaleString()}</strong>
                          {b.isNegotiated && (
                            <div style={{ fontSize: '0.68rem', color: '#6ee7b7' }}>
                              CODE: {b.negotiationCode}
                            </div>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: b.status === 'CONFIRMED' ? '#6ee7b7' : b.status === 'REJECTED' ? '#fca5a5' : '#FCBF49' }}>
                            {b.status}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <button type="button" onClick={() => handleUpdateBookingStatus(b.id, 'CONFIRMED')} style={actionBtn('#6ee7b7')}>
                              Confirm
                            </button>
                            <button type="button" onClick={() => handleUpdateBookingStatus(b.id, 'COMPLETED')} style={actionBtn('#FCBF49')}>
                              Done
                            </button>
                            <button type="button" onClick={() => handleUpdateBookingStatus(b.id, 'REJECTED')} style={actionBtn('#fca5a5')}>
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Booking-specific negotiation code generator */}
            <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem', display: 'grid', gap: '1rem' }}>
              <h3 style={{ fontSize: '1.05rem' }}>GENERATE 8-DIGIT BOOKING UNLOCK CODE</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
                <select
                  value={selectedBookingId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedBookingId(id);
                    const booking = bookings.find((item) => item.id === id);
                    if (booking) setNegotiationPrice(String(booking.totalPrice || ''));
                  }}
                >
                  <option value="">Any / new client</option>
                  {bookings.map((booking) => (
                    <option key={booking.id} value={booking.id}>
                      {booking.fullName} — {booking.reference}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  placeholder="Agreed amount (₦)"
                  value={negotiationPrice}
                  onChange={(e) => setNegotiationPrice(e.target.value)}
                />
                <select value={codeExpiry} onChange={(e) => setCodeExpiry(e.target.value as '24h' | '48h' | '7d')}>
                  <option value="24h">Valid for 24 hours</option>
                  <option value="48h">Valid for 48 hours</option>
                  <option value="7d">Valid for 7 days</option>
                </select>
                <button type="button" className="btn-primary" onClick={generateNegotiationCode}>
                  GENERATE CODE
                </button>
              </div>
              {revealedCode && (
                <div style={{ padding: '0.9rem', borderRadius: '8px', background: 'rgba(16,185,129,.14)', color: '#6ee7b7', fontWeight: 800 }}>
                  CODE: {revealedCode.code} · ₦{Number(revealedCode.customAmount).toLocaleString()}
                </div>
              )}
            </div>

            {/* Generated negotiation codes list */}
            <div className="glass-card" style={{ padding: '1.25rem', display: 'grid', gap: '1rem' }}>
              <h3 style={{ fontSize: '1.05rem' }}>GENERATED NEGOTIATION CODES</h3>
              {customCodes.length === 0 ? (
                <p style={{ color: '#888', fontSize: '0.85rem' }}>No negotiation codes generated yet.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700, fontSize: '0.8rem' }}>
                    <thead>
                      <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        <th style={thStyle}>CODE</th>
                        <th style={thStyle}>AMOUNT (₦)</th>
                        <th style={thStyle}>CLIENT</th>
                        <th style={thStyle}>EXPIRES</th>
                        <th style={thStyle}>STATUS</th>
                        <th style={thStyle}>ACTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customCodes.map((c) => {
                        const expired = c.expires_at && new Date(c.expires_at) < new Date();
                        const status = c.is_used ? 'Used' : expired ? 'Expired' : 'Active';
                        const statusColor = c.is_used ? '#6ee7b7' : expired ? '#fca5a5' : '#FCBF49';
                        return (
                          <tr key={c.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                            <td style={{ ...tdStyle, fontWeight: 700, letterSpacing: '0.05em' }}>{c.code}</td>
                            <td style={tdStyle}>₦{Number(c.custom_amount || c.customAmount || 0).toLocaleString()}</td>
                            <td style={tdStyle}>{c.client_name || c.clientName || '—'}</td>
                            <td style={tdStyle}>{c.expires_at ? new Date(c.expires_at).toLocaleString() : '—'}</td>
                            <td style={tdStyle}><span style={{ color: statusColor, fontWeight: 800, fontSize: '0.72rem' }}>{status}</span></td>
                            <td style={tdStyle}>
                              {!c.is_used && !expired && (
                                <button type="button" onClick={() => revokeCode(c.id)} style={actionBtn('#fca5a5')}>
                                  Revoke
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TOURS & TICKETING TAB ==================== */}
        {activeTab === 'tours' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <form onSubmit={handleSaveTour} className="glass-card" style={{ padding: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ fontSize: '1.3rem' }}>
                  {editingTourId ? 'EDIT SHOW & TICKETING' : 'CREATE TOUR SHOW & TICKETS'}
                </h2>
                {editingTourId && (
                  <button type="button" onClick={resetTourForm} className="btn-secondary" style={{ fontSize: '0.75rem', padding: '0.4rem 0.9rem' }}>
                    Cancel Edit
                  </button>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <div>
                  <label style={labelStyle}>DISPLAY DATE</label>
                  <input
                    required
                    placeholder="e.g. DEC 24"
                    value={tourForm.date}
                    onChange={(e) => setTourForm({ ...tourForm, date: e.target.value })}
                  />
                </div>
                <div>
                  <label style={labelStyle}>CITY</label>
                  <input
                    required
                    placeholder="e.g. Lagos"
                    value={tourForm.city}
                    onChange={(e) => setTourForm({ ...tourForm, city: e.target.value })}
                  />
                </div>
                <div>
                  <label style={labelStyle}>VENUE</label>
                  <input
                    required
                    placeholder="e.g. Landmark Beach"
                    value={tourForm.venue}
                    onChange={(e) => setTourForm({ ...tourForm, venue: e.target.value })}
                  />
                </div>
                <div>
                  <label style={labelStyle}>SHOW STATUS</label>
                  <select
                    value={tourForm.status}
                    onChange={(e) => setTourForm({ ...tourForm, status: e.target.value })}
                  >
                    <option value="TICKETS">TICKETS</option>
                    <option value="LIVE">LIVE</option>
                    <option value="SOLD OUT">SOLD OUT</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>MAX TICKETS / ORDER</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={tourForm.perOrderLimit}
                    onChange={(e) => setTourForm({ ...tourForm, perOrderLimit: Number(e.target.value) })}
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', paddingTop: '1.4rem' }}>
                  <input
                    type="checkbox"
                    id="ticketingEnabled"
                    checked={tourForm.ticketingEnabled}
                    onChange={(e) => setTourForm({ ...tourForm, ticketingEnabled: e.target.checked })}
                    style={{ width: 'auto' }}
                  />
                  <label htmlFor="ticketingEnabled" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                    Online Ticketing Enabled
                  </label>
                </div>
              </div>

              {/* Ticket Mode Radio Toggle */}
              <div
                style={{
                  padding: '1.25rem',
                  borderRadius: '14px',
                  background: 'rgba(255,255,255,0.025)',
                  border: '1px solid rgba(252,191,73,0.18)',
                  marginBottom: '1.5rem',
                }}
              >
                <div style={labelStyle}>TICKET DESIGN MODE</div>
                <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', marginTop: '0.6rem' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.55rem',
                      padding: '0.85rem 1.2rem',
                      borderRadius: '10px',
                      border:
                        tourForm.ticketMode === 'PLATFORM_DEFAULT'
                          ? '2px solid #FCBF49'
                          : '1px solid rgba(255,255,255,0.12)',
                      cursor: 'pointer',
                      flex: '1 1 240px',
                    }}
                  >
                    <input
                      type="radio"
                      name="ticketMode"
                      value="PLATFORM_DEFAULT"
                      checked={tourForm.ticketMode === 'PLATFORM_DEFAULT'}
                      onChange={() => setTourForm({ ...tourForm, ticketMode: 'PLATFORM_DEFAULT' })}
                      style={{ width: 'auto' }}
                    />
                    <div>
                      <strong>Platform Default Ticket</strong>
                      <div style={{ fontSize: '0.75rem', color: '#9C948E' }}>
                        Uses built-in DJ Sambat QR pass design — no artwork upload needed.
                      </div>
                    </div>
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.55rem',
                      padding: '0.85rem 1.2rem',
                      borderRadius: '10px',
                      border:
                        tourForm.ticketMode === 'EVENT_TICKET'
                          ? '2px solid #FCBF49'
                          : '1px solid rgba(255,255,255,0.12)',
                      cursor: 'pointer',
                      flex: '1 1 240px',
                    }}
                  >
                    <input
                      type="radio"
                      name="ticketMode"
                      value="EVENT_TICKET"
                      checked={tourForm.ticketMode === 'EVENT_TICKET'}
                      onChange={() => setTourForm({ ...tourForm, ticketMode: 'EVENT_TICKET' })}
                      style={{ width: 'auto' }}
                    />
                    <div>
                      <strong>Use Event Ticket</strong>
                      <div style={{ fontSize: '0.75rem', color: '#9C948E' }}>
                        Upload custom designed ticket flyer/artwork for buyers to preview &amp; receive.
                      </div>
                    </div>
                  </label>
                </div>

                {tourForm.ticketMode === 'EVENT_TICKET' && (
                  <div style={{ marginTop: '1.25rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', alignItems: 'center' }}>
                    <div>
                      <label style={labelStyle}>UPLOAD EVENT TICKET DESIGN</label>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingTicketArt}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setUploadingTicketArt(true);
                          try {
                            const uploaded = await uploadToStorage(file, 'tickets');
                            setTourForm((prev) => ({ ...prev, ticketImageUrl: uploaded.url }));
                            notify('ok', 'Event ticket design uploaded.');
                          } catch (err) {
                            notify('err', err instanceof Error ? err.message : 'Upload failed.');
                          } finally {
                            setUploadingTicketArt(false);
                          }
                        }}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>OR TICKET IMAGE URL</label>
                      <input
                        placeholder="https://..."
                        value={tourForm.ticketImageUrl}
                        onChange={(e) => setTourForm({ ...tourForm, ticketImageUrl: e.target.value })}
                      />
                    </div>
                    {tourForm.ticketImageUrl && (
                      <img
                        src={tourForm.ticketImageUrl}
                        alt="Ticket Preview"
                        style={{ marginTop: '0.8rem', borderRadius: '8px', maxHeight: 120, objectFit: 'cover' }}
                      />
                    )}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="btn-primary"
                style={{ padding: '0.7rem 1.4rem', fontSize: '0.85rem', borderRadius: '10px' }}
              >
                {editingTourId ? 'UPDATE SHOW' : 'CREATE SHOW'}
              </button>
            </form>

            {/* Tours List & Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ fontSize: '1.35rem' }}>TOUR SHOWS & TICKETS</h2>
                <button
                  type="button"
                  onClick={resetTourForm}
                  className="btn-secondary"
                  style={{ fontSize: '0.75rem', padding: '0.4rem 0.9rem' }}
                >
                  + ADD NEW SHOW
                </button>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 820 }}>
                  <thead>
                    <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                      <th style={thStyle}>SHOW DATE</th>
                      <th style={thStyle}>LOCATION</th>
                      <th style={thStyle}>STATUS</th>
                      <th style={thStyle}>TICKETS SOLD</th>
                      <th style={thStyle}>REVENUE</th>
                      <th style={thStyle}>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tours.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem', color: '#888' }}>
                          No tours found.
                        </td>
                      </tr>
                    ) : (
                      tours.map((tour) => (
                        <tr key={tour.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                          <td style={tdStyle}>
                            <div style={{ fontWeight: 700 }}>{tour.date}</div>
                            <div style={{ fontSize: '0.75rem', color: '#9C948E' }}>{tour.time}</div>
                          </td>
                          <td style={tdStyle}>
                            <div style={{ fontWeight: 700 }}>{tour.venue}</div>
                            <div style={{ fontSize: '0.75rem', color: '#9C948E' }}>{tour.city}</div>
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                color:
                                  tour.status === 'LIVE'
                                    ? '#6ee7b7'
                                    : tour.status === 'SOLD OUT'
                                    ? '#fca5a5'
                                    : '#FCBF49',
                              }}
                            >
                              {tour.status}
                            </span>
                          </td>
                          <td style={tdStyle}>
                            {tour.ticketStats ? (
                              <div style={{ fontWeight: 700 }}>
                                {tour.ticketStats.sold} / {tour.ticketStats.total} tickets
                              </div>
                            ) : (
                              <div style={{ color: '#888' }}>N/A</div>
                            )}
                          </td>
                          <td style={tdStyle}>
                            <div style={{ fontWeight: 700, color: '#FCBF49' }}>
                              ₦{Number(tour.revenue || 0).toLocaleString()}
                            </div>
                          </td>
                          <td style={tdStyle}>
                            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                onClick={() => handleEditTour(tour)}
                                style={actionBtn('#FCBF49')}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTour(tour.id)}
                                style={actionBtn('#fca5a5')}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================== MEDIA & CONTENT TAB ==================== */}
        {activeTab === 'media' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <form onSubmit={handleSaveMedia} className="glass-card" style={{ padding: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ fontSize: '1.3rem' }}>
                  {mediaEditingId ? 'EDIT MEDIA ITEM' : 'UPLOAD NEW MEDIA ITEM'}
                </h2>
                {mediaEditingId && (
                  <button type="button" onClick={resetMediaForm} className="btn-secondary" style={{ fontSize: '0.75rem', padding: '0.4rem 0.9rem' }}>
                    Cancel Edit
                  </button>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <div>
                  <label style={labelStyle}>TARGET SECTION</label>
                  <select
                    value={mediaForm.target}
                    onChange={(e) => setMediaForm({ ...mediaForm, target: e.target.value })}
                  >
                    {SECTION_TARGETS.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>MEDIA TITLE</label>
                  <input
                    required
                    placeholder="Enter media title"
                    value={mediaForm.title}
                    onChange={(e) => setMediaForm({ ...mediaForm, title: e.target.value })}
                  />
                </div>
                <div>
                  <label style={labelStyle}>MEDIA TYPE</label>
                  <select
                    value={mediaForm.mediaType}
                    onChange={(e) => setMediaForm({ ...mediaForm, mediaType: e.target.value as any })}
                  >
                    <option value="image">Image</option>
                    <option value="video">Video</option>
                    <option value="audio">Audio</option>
                    <option value="youtube">YouTube Video</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>ORIENTATION</label>
                  <select
                    value={mediaForm.orientation}
                    onChange={(e) => setMediaForm({ ...mediaForm, orientation: e.target.value as any })}
                  >
                    <option value="landscape">Landscape</option>
                    <option value="portrait">Portrait</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>UPLOAD MEDIA FILE</label>
                  <input
                    type="file"
                    accept="image/*,video/*,audio/*"
                    disabled={uploadingMedia}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingMedia(true);
                      try {
                        const uploaded = await uploadToStorage(file, mediaForm.target);
                        setMediaForm((prev) => ({ ...prev, mediaUrl: uploaded.url, storagePath: uploaded.storagePath }));
                        notify('ok', 'Media file uploaded.');
                      } catch (err) {
                        notify('err', err instanceof Error ? err.message : 'Upload failed.');
                      } finally {
                        setUploadingMedia(false);
                      }
                    }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>OR MEDIA URL</label>
                  <input
                    placeholder="https://..."
                    value={mediaForm.mediaUrl}
                    onChange={(e) => setMediaForm({ ...mediaForm, mediaUrl: e.target.value })}
                  />
                </div>
                <div>
                  <label style={labelStyle}>POSTER IMAGE (optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingMedia}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingMedia(true);
                      try {
                        const uploaded = await uploadToStorage(file, mediaForm.target);
                        setMediaForm((prev) => ({ ...prev, posterUrl: uploaded.url }));
                        notify('ok', 'Poster image uploaded.');
                      } catch (err) {
                        notify('err', err instanceof Error ? err.message : 'Upload failed.');
                      } finally {
                        setUploadingMedia(false);
                      }
                    }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>CAPTION / ALT TEXT</label>
                  <textarea
                    placeholder="Enter caption or alt text for the media"
                    value={mediaForm.caption}
                    onChange={(e) => setMediaForm({ ...mediaForm, caption: e.target.value })}
                    style={{ minHeight: 60 }}
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', paddingTop: '1.4rem' }}>
                  <input
                    type="checkbox"
                    id="isActive"
                    checked={mediaForm.isActive}
                    onChange={(e) => setMediaForm({ ...mediaForm, isActive: e.target.checked })}
                    style={{ width: 'auto' }}
                  />
                  <label htmlFor="isActive" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                    Active on Site
                  </label>
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary"
                style={{ padding: '0.7rem 1.4rem', fontSize: '0.85rem', borderRadius: '10px' }}
              >
                {mediaEditingId ? 'UPDATE MEDIA ITEM' : 'UPLOAD MEDIA ITEM'}
              </button>
            </form>

            {/* Media List & Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ fontSize: '1.35rem' }}>MEDIA LIBRARY</h2>
                <button
                  type="button"
                  onClick={resetMediaForm}
                  className="btn-secondary"
                  style={{ fontSize: '0.75rem', padding: '0.4rem 0.9rem' }}
                >
                  + ADD NEW MEDIA
                </button>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 820 }}>
                  <thead>
                    <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                      <th style={thStyle}>TITLE</th>
                      <th style={thStyle}>TYPE</th>
                      <th style={thStyle}>ORIENTATION</th>
                      <th style={thStyle}>STATUS</th>
                      <th style={thStyle}>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mediaAssets.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', padding: '2.5rem', color: '#888' }}>
                          No media items found.
                        </td>
                      </tr>
                    ) : (
                      mediaAssets.map((item) => (
                        <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                          <td style={tdStyle}>
                            <div style={{ fontWeight: 700 }}>{item.title}</div>
                            <div style={{ fontSize: '0.75rem', color: '#9C948E' }}>{item.caption}</div>
                          </td>
                          <td style={tdStyle}>
                            <div style={{ textTransform: 'capitalize', fontWeight: 700 }}>{item.mediaType}</div>
                          </td>
                          <td style={tdStyle}>
                            <div style={{ textTransform: 'capitalize', fontWeight: 700 }}>{item.orientation}</div>
                          </td>
                          <td style={tdStyle}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: item.isActive ? '#6ee7b7' : '#fca5a5' }}>
                              {item.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td style={tdStyle}>
                            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                onClick={() => handleEditMedia(item)}
                                style={actionBtn('#FCBF49')}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMedia(item.id)}
                                style={actionBtn('#fca5a5')}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================== PRICING & CODES TAB ==================== */}
        {activeTab === 'pricing' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            {/* State Pricing Table */}
            <div className="glass-card" style={{ padding: '2rem' }}>
              <h2 style={{ marginBottom: '1.5rem', fontSize: '1.35rem' }}>STATE TICKET PRICING</h2>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
                <div>
                  <label style={labelStyle}>STATE</label>
                  <input
                    placeholder="Enter state name"
                    value={newStatePrice.stateName}
                    onChange={(e) => setNewStatePrice({ ...newStatePrice, stateName: e.target.value })}
                  />
                </div>
                <div>
                  <label style={labelStyle}>PRICE (₦)</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Enter price"
                    value={newStatePrice.price}
                    onChange={(e) => setNewStatePrice({ ...newStatePrice, price: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1rem' }}>
                <button
                  type="button"
                  onClick={handleAddStatePrice}
                  className="btn-primary"
                  style={{ padding: '0.6rem 1.2rem', fontSize: '0.85rem' }}
                >
                  SAVE STATE PRICE
                </button>
              </div>

              <div style={{ marginTop: '1.5rem', overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 820 }}>
                  <thead>
                    <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                      <th style={thStyle}>STATE</th>
                      <th style={thStyle}>PRICE (₦)</th>
                      <th style={thStyle}>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statePrices.length === 0 ? (
                      <tr>
                        <td colSpan={3} style={{ textAlign: 'center', padding: '2.5rem', color: '#888' }}>
                          No state pricing found.
                        </td>
                      </tr>
                    ) : (
                      statePrices.map((sp) => (
                        <tr key={sp.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                          <td style={tdStyle}>
                            <div style={{ fontWeight: 700 }}>{sp.stateName}</div>
                          </td>
                          <td style={tdStyle}>
                            <div style={{ fontWeight: 700, color: '#FCBF49' }}>₦{Number(sp.price).toLocaleString()}</div>
                          </td>
                          <td style={tdStyle}>
                            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                onClick={() => handleDeleteStatePrice(sp.id)}
                                style={actionBtn('#fca5a5')}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================== WAITLIST TAB ==================== */}
        {activeTab === 'waitlist' && (
          <div className="glass-card" style={{ padding: '2rem' }}>
            <h2 style={{ marginBottom: '1.5rem', fontSize: '1.35rem' }}>VIP WAITLIST LEADS</h2>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 820 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    <th style={thStyle}>NAME</th>
                    <th style={thStyle}>PHONE</th>
                    <th style={thStyle}>EMAIL</th>
                    <th style={thStyle}>STATE</th>
                    <th style={thStyle}>REFERRED BY</th>
                    <th style={thStyle}>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {waitlist.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem', color: '#888' }}>
                        No waitlist entries found.
                      </td>
                    </tr>
                  ) : (
                    waitlist.map((entry) => (
                      <tr key={entry.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 700 }}>{entry.fullName}</div>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 700, color: '#FCBF49' }}>{entry.phone}</div>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 700, color: '#9C948E' }}>{entry.email}</div>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 700 }}>{entry.state}</div>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 700, color: '#9C948E' }}>{entry.referrer || 'N/A'}</div>
                        </td>
                        <td style={tdStyle}>
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              color: entry.isActive ? '#6ee7b7' : '#fca5a5',
                            }}
                                                   >
                            {entry.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== PAYMENTS TAB ==================== */}
        {activeTab === 'payments' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div className="glass-card" style={{ padding: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
                <h2>PAYMENTS &amp; RECONCILIATION</h2>
                <input placeholder="Search reference, email or phone" value={paymentSearch} onChange={(e) => setPaymentSearch(e.target.value)} style={{ maxWidth: 360 }} />
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 900 }}>
                  <thead><tr><th style={thStyle}>REFERENCE</th><th style={thStyle}>TYPE</th><th style={thStyle}>CUSTOMER</th><th style={thStyle}>AMOUNT</th><th style={thStyle}>STATUS</th><th style={thStyle}>ACTIONS</th></tr></thead>
                  <tbody>{filteredPayments.map((payment) => (
                    <tr key={payment.id} style={{ borderBottom: '1px solid rgba(255,255,255,.05)' }}>
                      <td style={tdStyle}><strong>{payment.reference}</strong><div style={{ color: '#888', fontSize: '.72rem' }}>{new Date(payment.created_at).toLocaleString()}</div></td>
                      <td style={tdStyle}>{payment.entity_type}</td>
                      <td style={tdStyle}><strong>{payment.customer_email}</strong><div style={{ color: '#888', fontSize: '.72rem' }}>{payment.customer_phone}</div></td>
                      <td style={tdStyle}><strong style={{ color: '#FCBF49' }}>₦{Number(payment.amount).toLocaleString()}</strong></td>
                      <td style={tdStyle}><span style={{ color: payment.status === 'CONFIRMED' ? '#6ee7b7' : payment.status === 'DISPUTED' ? '#fca5a5' : '#fbbf24', fontWeight: 800 }}>{payment.status}</span></td>
                      <td style={tdStyle}><div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
                        {payment.status !== 'CONFIRMED' && <>
                          <button type="button" style={actionBtn('#C8C0B9')} onClick={async () => {
                            const res = await fetch('/api/payments/reverify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reference: payment.reference }) });
                            const data = await res.json();
                            notify(res.ok ? 'ok' : 'err', data.verified ? 'Payment confirmed.' : (data.error || `Status: ${data.status}`));
                            fetchAllData();
                          }}>Re-query Gateway</button>
                          <button type="button" style={actionBtn('#FCBF49')} onClick={async () => {
                            const res = await fetch('/api/admin/payments/request-otp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentId: payment.id }) });
                            const data = await res.json();
                            if (!res.ok) return notify('err', data.error || 'Could not send OTP');
                            setOtpModal({ paymentId: payment.id, reference: payment.reference });
                            setOtpCode(''); setOtpNote('');
                            notify('ok', `OTP sent to ${data.adminEmail}`);
                          }}>Manually Confirm (OTP)</button>
                        </>}
                      </div></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
              <div className="glass-card" style={{ padding: '2rem' }}>
                <h3>BLOCKED DATES</h3>
                <div style={{ display: 'grid', gap: '.75rem', margin: '1rem 0' }}>
                  <input type="date" value={newBlockedDate.date} onChange={(e) => setNewBlockedDate({ ...newBlockedDate, date: e.target.value })} />
                  <input placeholder="Reason" value={newBlockedDate.reason} onChange={(e) => setNewBlockedDate({ ...newBlockedDate, reason: e.target.value })} />
                  <button type="button" className="btn-primary" onClick={async () => {
                    const res = await fetch('/api/blocked-dates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ blockedDate: newBlockedDate.date, reason: newBlockedDate.reason }) });
                    if (!res.ok) { const data = await res.json(); notify('err', data.error); return; }
                    setNewBlockedDate({ date: '', reason: '' }); notify('ok', 'Date blocked.'); fetchAllData();
                  }}>BLOCK DATE</button>
                </div>
                {blockedDates.map((blocked) => <div key={blocked.id || blocked.blocked_date} style={listRowStyle}><div><strong>{blocked.blocked_date}</strong><div style={{ color: '#888', fontSize: '.75rem' }}>{blocked.reason}</div></div>{blocked.id && <button type="button" style={actionBtn('#fca5a5')} onClick={async () => { await fetch('/api/blocked-dates', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: blocked.id }) }); fetchAllData(); }}>Remove</button>}</div>)}
              </div>

              <div className="glass-card" style={{ padding: '2rem' }}>
                <h3>PLATFORM SETTINGS</h3>
                <div style={{ display: 'grid', gap: '.75rem', marginTop: '1rem' }}>
                  <input placeholder="WhatsApp number (country code)" value={platformSettings.whatsapp_number || ''} onChange={(e) => setPlatformSettings({ ...platformSettings, whatsapp_number: e.target.value })} />
                  <input type="email" placeholder="Admin notification email" value={platformSettings.admin_notification_email || ''} onChange={(e) => setPlatformSettings({ ...platformSettings, admin_notification_email: e.target.value })} />
                  <input type="number" placeholder="Base booking rate" value={platformSettings.default_booking_rate || ''} onChange={(e) => setPlatformSettings({ ...platformSettings, default_booking_rate: e.target.value })} />
                  <textarea placeholder="Booking WhatsApp template" value={platformSettings.booking_whatsapp_template || ''} onChange={(e) => setPlatformSettings({ ...platformSettings, booking_whatsapp_template: e.target.value })} />
                  <textarea placeholder="Dispute WhatsApp template" value={platformSettings.dispute_whatsapp_template || ''} onChange={(e) => setPlatformSettings({ ...platformSettings, dispute_whatsapp_template: e.target.value })} />
                  <button type="button" className="btn-primary" onClick={async () => {
                    const res = await fetch('/api/platform-settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ whatsappNumber: platformSettings.whatsapp_number, adminNotificationEmail: platformSettings.admin_notification_email, defaultBookingRate: platformSettings.default_booking_rate, bookingWhatsappTemplate: platformSettings.booking_whatsapp_template, disputeWhatsappTemplate: platformSettings.dispute_whatsapp_template }) });
                    const data = await res.json(); notify(res.ok ? 'ok' : 'err', res.ok ? 'Platform settings saved.' : data.error); if (res.ok) fetchAllData();
                  }}>SAVE PLATFORM SETTINGS</button>
                </div>
              </div>
            </div>

            {otpModal && <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,.78)', display: 'grid', placeItems: 'center', padding: '1rem' }} onClick={() => setOtpModal(null)}>
              <div className="glass-card" style={{ width: 'min(460px, 100%)', padding: '2rem' }} onClick={(e) => e.stopPropagation()}>
                <h3>Confirm {otpModal.reference}</h3>
                <p style={{ color: '#9C948E', fontSize: '.85rem' }}>Enter the 6-digit OTP sent to the admin email.</p>
                <input inputMode="numeric" maxLength={6} placeholder="000000" value={otpCode} onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))} style={{ textAlign: 'center', letterSpacing: '.35em', fontSize: '1.4rem', margin: '1rem 0' }} />
                <textarea placeholder="Optional receipt/reconciliation note" value={otpNote} onChange={(e) => setOtpNote(e.target.value)} />
                <button type="button" className="btn-primary" style={{ width: '100%', marginTop: '1rem' }} onClick={async () => {
                  const res = await fetch('/api/admin/payments/confirm-with-otp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentId: otpModal.paymentId, otp: otpCode, notes: otpNote }) });
                  const data = await res.json(); if (!res.ok) return notify('err', data.error || 'Confirmation failed'); setOtpModal(null); notify('ok', 'Payment confirmed and user notified.'); fetchAllData();
                }}>CONFIRM PAYMENT</button>
              </div>
            </div>}
          </div>
        )}
      </div>
    </main>
  );
}

const metricLabel: CSSProperties = {
  fontSize: '0.85rem',
  color: '#C8C0B9',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  marginBottom: '0.4rem',
};

const metricValue: CSSProperties = {
  fontSize: '1.5rem',
  fontWeight: 700,
  lineHeight: 1.2,
};

const listRowStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '0.8rem 0',
  borderBottom: '1px solid rgba(255,255,255,0.06)',
};

const labelStyle: CSSProperties = {
  fontSize: '0.82rem',
  color: '#C8C0B9',
  marginBottom: '0.4rem',
};

const thStyle: CSSProperties = {
  padding: '0.8rem',
  fontSize: '0.85rem',
  color: '#C8C0B9',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  borderBottom: '1px solid rgba(255,255,255,0.1)',
};

const tdStyle: CSSProperties = {
  padding: '0.8rem',
  fontSize: '0.9rem',
  color: '#F3F0E8',
};

const actionBtn = (color: string) => ({
  padding: '0.4rem 0.8rem',
  borderRadius: '8px',
  fontSize: '0.75rem',
  fontWeight: 600,
  color: '#fff',
  background: color,
  border: 'none',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.3rem',
});