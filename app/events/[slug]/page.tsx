'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import TicketPass from '@/components/TicketPass';

export default function EventTicketPage() {
  const params=useParams();
  const slug=String(params.slug||'');
  const [event,setEvent]=useState<any>(null);
  const [tierId,setTierId]=useState('');
  const [quantity,setQuantity]=useState(1);
  const [buyer,setBuyer]=useState({name:'',email:'',phone:''});
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [paymentSuccess,setPaymentSuccess]=useState(false);
  const [tickets,setTickets]=useState<any[]>([]);

  useEffect(()=>{
    fetch('/api/events').then(r=>r.ok?r.json():[]).then((rows:any[])=>{
      const found=(rows||[]).find((row:any)=>row.slug===slug);
      setEvent(found||null); if(found?.ticketTiers?.[0])setTierId(found.ticketTiers[0].id);
    }).finally(()=>setLoading(false));
  },[slug]);

  useEffect(()=>{
    const ref=new URLSearchParams(window.location.search).get('payment_ref')||new URLSearchParams(window.location.search).get('reference');
    if(ref) {
      setBusy(true);
      fetch(`/api/event-payments/verify?reference=${encodeURIComponent(ref)}`).then(async r=>{const d=await r.json(); if(!r.ok||!d.verified)throw new Error(d.error||'Payment verification failed');setPaymentSuccess(true);setTickets(d.tickets||[]);}).catch(e=>setError(e instanceof Error?e.message:'Unable to verify payment')).finally(()=>setBusy(false));
    }
  },[]);

  const checkout=async(e:React.FormEvent)=>{
    e.preventDefault();setBusy(true);setError('');
    try{const r=await fetch('/api/event-checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId:event.id,tierId,quantity,name:buyer.name,email:buyer.email,phone:buyer.phone})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Checkout failed');window.location.href=d.authorizationUrl;}catch(e){setError(e instanceof Error?e.message:'Checkout failed')}finally{setBusy(false)}
  };

  if(loading)return <main><Navigation/><section style={{padding:'9rem 2rem',textAlign:'center'}}>Loading event…</section><Footer/></main>;
  if(!event)return <main><Navigation/><section style={{padding:'9rem 2rem',textAlign:'center'}}>Event not found.</section><Footer/></main>;

  const tier=event.ticketTiers?.find((t:any)=>t.id===tierId);
  const remaining=tier?.remaining||0;

  return <main style={{minHeight:'100vh',background:'#070709',color:'#fff'}}><Navigation/><section style={{padding:'8rem 0 5rem'}} data-rope-tag="Event Ticket"><div className="container" style={{maxWidth:980}}>
    {paymentSuccess&&<div className="glass-card" style={{padding:'2rem',textAlign:'center',marginBottom:'2rem'}}><h2 style={{color:'#6ee7b7'}}>Payment Successful! Check your WhatsApp and Email for your official ticket.</h2><p style={{color:'#9C948E'}}>Your digital ticket is ready below.</p></div>}
    <div className="glass-card" style={{overflow:'hidden',marginBottom:'2rem'}}>{event.bannerUrl&&<img src={event.bannerUrl} alt={event.eventTitle} style={{width:'100%',maxHeight:360,objectFit:'cover'}}/>}<div style={{padding:'2rem'}}><div style={{color:'#FCBF49',fontWeight:900}}>{event.artistName}</div><h1>{event.eventTitle}</h1><p style={{color:'#9C948E'}}>{event.description}</p><p>{event.venueName} · {event.venueAddress}</p><p>{event.eventDate} {event.eventTime}</p></div></div>
    {tickets.length>0?<div style={{display:'grid',gap:'1.25rem'}}>{tickets.map((ticket:any)=><TicketPass key={ticket.id||ticket.ticket_code} ticket={ticket}/>)}</div>:event.isAuthorizedSeller?<form onSubmit={checkout} className="glass-card" style={{padding:'2rem',display:'grid',gap:'1rem'}}>
      {error&&<p style={{color:'#fca5a5'}}>{error}</p>}<h2>Select Ticket</h2>
      <select value={tierId} onChange={e=>setTierId(e.target.value)}>{event.ticketTiers.map((t:any)=><option key={t.id} value={t.id} disabled={t.remaining<=0}>{t.tierName} — ₦{t.price.toLocaleString()} ({t.remaining} remaining)</option>)}</select>
      <div style={{display:'flex',alignItems:'center',gap:'1rem'}}><button type="button" className="btn-secondary" onClick={()=>setQuantity(q=>Math.max(1,q-1))}>−</button><strong>{quantity}</strong><button type="button" className="btn-secondary" disabled={quantity>=remaining} onClick={()=>setQuantity(q=>q+1)}>＋</button></div>
      <input required placeholder="Buyer Name" value={buyer.name} onChange={e=>setBuyer({...buyer,name:e.target.value})}/><input required type="email" placeholder="Email" value={buyer.email} onChange={e=>setBuyer({...buyer,email:e.target.value})}/><input required type="tel" placeholder="WhatsApp Phone" value={buyer.phone} onChange={e=>setBuyer({...buyer,phone:e.target.value})}/>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:'1rem'}}><strong style={{color:'#FCBF49',fontSize:'1.25rem'}}>₦{((tier?.price||0)*quantity).toLocaleString()}</strong><button className="btn-primary" disabled={busy||remaining<=0}>{busy?'PROCESSING…':'BUY TICKETS'}</button></div>
    </form>:<div className="glass-card" style={{padding:'2rem',textAlign:'center'}}>{event.externalInfoLabel||'Partner Showcase / Info Only'} — no ticket purchase is available.</div>}
  </div></section><Footer/></main>;
}
