'use client';

import { useEffect, useMemo, useState } from 'react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { CalendarCheck, MapPin, MessageCircle, CheckCircle2, AlertCircle } from 'lucide-react';

const EVENT_TYPES = ['Wedding','Club / Nightclub','Concert / Festival','Corporate','Birthday / Private VIP','Other'];

export default function BookingEngine() {
  const [form, setForm] = useState({
    fullName:'', email:'', phone:'', eventType:'Wedding', eventDate:'', eventTime:'', durationHours:'4',
    venueName:'', venueAddress:'', cityState:'', manualAddress:false, negotiationCode:''
  });
  const [placeId,setPlaceId] = useState<string|null>(null);
  const [lat,setLat] = useState<number|null>(null);
  const [lng,setLng] = useState<number|null>(null);
  const [mapsReady,setMapsReady] = useState(false);
  const [blocked,setBlocked] = useState<Array<{blocked_date:string;reason:string}>>([]);
  const [confirmedDates,setConfirmedDates] = useState<string[]>([]);
  const [customAmount,setCustomAmount] = useState<number|null>(null);
  const [codeStatus,setCodeStatus] = useState('');
  const [submitting,setSubmitting] = useState(false);
  const [error,setError] = useState('');
  const [success,setSuccess] = useState<any>(null);
  const [settings,setSettings] = useState<any>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/settings').then(r=>r.ok?r.json():{}).catch(()=>({})),
      fetch('/api/blocked-dates').then(r=>r.ok?r.json():[]).catch(()=>[]),
      fetch('/api/bookings').then(r=>r.ok?r.json():[]).catch(()=>[]),
    ]).then(([settingsData,blockedData,bookingsData])=>{
      setSettings(settingsData);
      setBlocked(Array.isArray(blockedData)?blockedData:[]);
      setConfirmedDates((Array.isArray(bookingsData)?bookingsData:[])
        .filter((b:any)=>b.paymentStatus==='CONFIRMED' || b.status==='CONFIRMED')
        .map((b:any)=>b.eventDate));
    });
  },[]);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!key) return;
    if ((window as any).google?.maps?.places) { setMapsReady(true); return; }
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&libraries=places&v=weekly`;
    script.async=true;
    script.onload=()=>setMapsReady(true);
    script.onerror=()=>setMapsReady(false);
    document.head.appendChild(script);
  },[]);

  useEffect(() => {
    if (!mapsReady || form.manualAddress) return;
    const places=(window as any).google?.maps?.places;
    if (!places?.PlaceAutocompleteElement) return;
    const host=document.getElementById('venue-autocomplete');
    if (!host) return;
    host.replaceChildren();
    const element=new places.PlaceAutocompleteElement({ includedRegionCodes:['ng'] });
    element.placeholder='Search venue or hall in Nigeria';
    element.addEventListener('gmp-placeselect',async (event:any)=>{
      try {
        const prediction=event.placePrediction || event.place;
        const place=prediction?.place ? prediction.place : prediction;
        if (place?.fetchFields) await place.fetchFields({ fields:['displayName','formattedAddress','location','id'] });
        const address=place?.formattedAddress || place?.formatted_address || '';
        const name=place?.displayName || place?.name || place?.primaryText?.text || '';
        setForm(prev=>({...prev, venueName:String(name), venueAddress:String(address)}));
        setPlaceId(place?.id || place?.placeId || null);
        setLat(place?.location?.lat?.() || place?.location?.lat || null);
        setLng(place?.location?.lng?.() || place?.location?.lng || null);
      } catch {
        setForm(prev=>({...prev,manualAddress:true}));
      }
    });
    host.appendChild(element);
  },[mapsReady,form.manualAddress]);

  const standardAmount = useMemo(()=>{
    const eventKey=form.eventType.toLowerCase().includes('wedding')?'wedding':form.eventType.toLowerCase().includes('club')?'club':form.eventType.toLowerCase().includes('birthday')?'birthday':'corporate';
    return Number(settings?.[`price_${eventKey}`] || ({Wedding:150000,Club:180000,Birthday:50000,Corporate:200000} as any)[form.eventType] || 150000);
  },[settings,form.eventType]);
  const total = customAmount ?? standardAmount;
  const dateUnavailable = blocked.some(d=>d.blocked_date===form.eventDate) || confirmedDates.includes(form.eventDate);

  const verifyCode=async()=>{
    setCodeStatus('Verifyingâ€¦'); setError('');
    try {
      const res=await fetch('/api/bookings/verify-code',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:form.negotiationCode})});
      const data=await res.json();
      if(!res.ok) throw new Error(data.error||'Invalid code');
      setCustomAmount(Number(data.customAmount)); setCodeStatus('Custom rate unlocked');
    } catch(err){ setCustomAmount(null); setCodeStatus(err instanceof Error?err.message:'Code could not be verified'); }
  };

  const submit=async(e:React.FormEvent)=>{
    e.preventDefault(); setError('');
    if(dateUnavailable){setError('This date is unavailable. Choose another date.');return;}
    setSubmitting(true);
    try {
      const response=await fetch('/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        fullName:form.fullName,email:form.email,phone:form.phone,eventType:form.eventType,eventDate:form.eventDate,eventTime:form.eventTime,
        durationHours:form.durationHours,venueName:form.venueName,venueAddress:form.manualAddress?`${form.venueAddress}${form.cityState?`, ${form.cityState}`:''}`:form.venueAddress,
        venuePlaceId:placeId,venueLat:lat,venueLng:lng,isManualAddress:form.manualAddress,negotiationCode:customAmount!==null?form.negotiationCode:''
      })});
      const data=await response.json(); if(!response.ok) throw new Error(data.error||'Unable to create booking');
      const checkout=await fetch('/api/booking-checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:form.email,amount:total,bookingRef:data.bookingRef||data.reference})});
      const checkoutData=await checkout.json(); if(!checkout.ok) throw new Error(checkoutData.error||'Unable to start payment');
      setSuccess({booking:data,authorizationUrl:checkoutData.authorizationUrl,reference:checkoutData.reference});
    } catch(err){setError(err instanceof Error?err.message:'Booking could not be submitted');}
    finally{setSubmitting(false)}
  };

  const whatsapp=()=>{
    const number=String(settings?.whatsapp_number||process.env.NEXT_PUBLIC_WHATSAPP_NUMBER||'2348000000000').replace(/\D/g,'');
    const message=`Hi Sambat, Iâ€™d like to negotiate a booking.\nName: ${form.fullName||'[Name]'}\nDate: ${form.eventDate||'[Date]'}\nEvent: ${form.eventType}\nVenue: ${form.venueName||'[Venue]'}`;
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(message)}`,'_blank','noopener,noreferrer');
  };

  return <main style={{minHeight:'100vh',background:'#070709'}}><Navigation />
    <section style={{padding:'2rem 0 5rem'}} data-rope-tag="Event Booking"><div className="container" style={{maxWidth:980}}>
      <div style={{textAlign:'center',marginBottom:'2.5rem'}}><div className="badge-live"><CalendarCheck size={14}/> OFFICIAL BOOKING ENGINE</div><h1 className="section-title">BOOK THE <span className="text-gradient">EXPERIENCE</span></h1></div>
      {success ? <div className="glass-card" style={{padding:'3rem',textAlign:'center'}}><CheckCircle2 size={46} color="#10B981"/><h2 style={{margin:'1rem 0'}}>BOOKING RESERVED</h2><p>Reference: <strong>{success.booking.bookingRef||success.booking.reference}</strong></p><p style={{color:'#9C948E',margin:'1rem 0'}}>Complete payment to lock this date.</p><a className="btn-primary" href={success.authorizationUrl}>PROCEED TO SECURE PAYMENT</a></div> :
      <form onSubmit={submit} className="glass-card" style={{padding:'clamp(1.25rem,4vw,2.5rem)',display:'grid',gap:'1.25rem'}}>
        {error&&<div style={{padding:'1rem',borderRadius:'12px',background:'rgba(239,68,68,.12)',color:'#fca5a5',display:'flex',gap:'8px'}}><AlertCircle size={18}/>{error}</div>}
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:'1rem'}}>
          <label><span>Event Type</span><select value={form.eventType} onChange={e=>setForm({...form,eventType:e.target.value})}>{EVENT_TYPES.map(v=><option key={v}>{v}</option>)}</select></label>
          <label><span>Event Date</span><input type="date" required min={new Date().toISOString().slice(0,10)} value={form.eventDate} onChange={e=>setForm({...form,eventDate:e.target.value})}/></label>
          <label><span>Event Time</span><input type="time" required value={form.eventTime} onChange={e=>setForm({...form,eventTime:e.target.value})}/></label>
          <label><span>Duration / Package</span><select value={form.durationHours} onChange={e=>setForm({...form,durationHours:e.target.value})}><option value="2">2 Hours</option><option value="4">4 Hours</option><option value="6">6 Hours</option><option value="8">Full Day / 8 Hours</option></select></label>
        </div>
        {dateUnavailable&&form.eventDate&&<div style={{color:'#fbbf24',fontSize:'0.85rem'}}>âš  This date is blocked or already confirmed.</div>}

        <div>
          <label style={{display:'flex',gap:'8px',alignItems:'center',marginBottom:'0.75rem'}}><input type="checkbox" checked={form.manualAddress} onChange={e=>setForm({...form,manualAddress:e.target.checked})}/> Enter address manually</label>
          {!form.manualAddress ? <div id="venue-autocomplete" style={{minHeight:48}}/> : <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:'1rem'}}>
            <input required placeholder="Venue / Hall Name" value={form.venueName} onChange={e=>setForm({...form,venueName:e.target.value})}/>
            <input required placeholder="Street Address" value={form.venueAddress} onChange={e=>setForm({...form,venueAddress:e.target.value})}/>
            <input required placeholder="City / State" value={form.cityState} onChange={e=>setForm({...form,cityState:e.target.value})}/>
          </div>}
          {!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY&&!form.manualAddress&&<small style={{color:'#9C948E'}}>Maps is unavailable. Enable manual address entry above.</small>}
        </div>

        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:'1rem'}}>
          <input required placeholder="Client Name" value={form.fullName} onChange={e=>setForm({...form,fullName:e.target.value})}/>
          <input required type="email" placeholder="Email Address" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/>
          <input required type="tel" placeholder="WhatsApp Phone" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/>
        </div>

        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))',gap:'1rem',alignItems:'end'}}>
          <button type="button" className="btn-secondary" onClick={whatsapp}><MessageCircle size={16}/> WhatsApp Booking</button>
          <div><label>8-Digit Unlock Code</label><div style={{display:'flex',gap:'8px'}}><input maxLength={8} placeholder="ABCDEFGH" value={form.negotiationCode} onChange={e=>setForm({...form,negotiationCode:e.target.value.toUpperCase()})}/><button type="button" className="btn-secondary" onClick={verifyCode}>APPLY</button></div>{codeStatus&&<small style={{color:customAmount!==null?'#6ee7b7':'#fbbf24'}}>{codeStatus}</small>}</div>
        </div>

        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:'1rem',flexWrap:'wrap',borderTop:'1px solid rgba(255,255,255,.08)',paddingTop:'1.25rem'}}>
          <div><small style={{color:'#9C948E'}}>CHECKOUT TOTAL</small><div style={{fontSize:'1.8rem',fontWeight:900,color:'#FCBF49'}}>â‚¦{total.toLocaleString('en-NG')}</div>{customAmount!==null&&<small style={{color:'#6ee7b7'}}>Custom unlocked rate</small>}</div>
          <button className="btn-primary" disabled={submitting||dateUnavailable||!form.venueName} type="submit">{submitting?'RESERVINGâ€¦':'PROCEED TO PAYMENT'}</button>
        </div>
      </form>}
    </div></section><Footer/></main>;
}
