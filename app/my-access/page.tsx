'use client';

import { useState } from 'react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { QRCodeSVG } from 'qrcode.react';
import { Search, Ticket, CalendarCheck, RefreshCw } from 'lucide-react';

export default function MyAccessPage() {
  const [query,setQuery]=useState('');
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [result,setResult]=useState<any>(null);
  const [whatsappNumber,setWhatsappNumber]=useState('2348000000000');

  const lookup=async(e?:React.FormEvent)=>{
    e?.preventDefault();setLoading(true);setError('');
    try{
      const res=await fetch(`/api/my-access?q=${encodeURIComponent(query.trim())}`);const data=await res.json();if(!res.ok)throw new Error(data.error||'Lookup failed');setResult(data);
      const settingsRes=await fetch('/api/site-content');const settings=await settingsRes.json();if(settings?.whatsapp_number)setWhatsappNumber(String(settings.whatsapp_number).replace(/\D/g,''));
    }catch(e){setError(e instanceof Error?e.message:'Lookup failed')}finally{setLoading(false)}
  };

  const alreadyPaid=async(reference:string,entityType:string,amount:number,phone:string)=>{
    setLoading(true);setError('');
    try{
      const res=await fetch('/api/payments/reverify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reference})});const data=await res.json();
      if(!res.ok&&!data.escalate)throw new Error(data.error||'Payment still pending');
      if(data.verified){await lookup();return}
      if(data.escalate){
        const message=`Hello Admin, I need help reconciling a payment.\nReference: ${reference}\nType: ${entityType}\nAmount: ₦${Number(amount).toLocaleString()}\nCustomer Contact: ${phone || query}\nI have attached my payment receipt.`;
        window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`,'_blank','noopener,noreferrer');
      }
    }catch(e){setError(e instanceof Error?e.message:'Unable to re-query payment')}finally{setLoading(false)}
  };

  return <main style={{minHeight:'100vh',background:'#070709',color:'#fff'}}><Navigation/><section style={{padding:'8rem 0 5rem'}} data-rope-tag="Booking Lookup"><div className="container" style={{maxWidth:900}}>
    <div style={{textAlign:'center',marginBottom:'2rem'}}><div className="badge-live"><Search size={14}/> PUBLIC LOOKUP PORTAL</div><h1 className="section-title">MY <span className="text-gradient">ACCESS</span></h1><p style={{color:'#9C948E'}}>Find your bookings and official tickets using email, WhatsApp phone, or reference code.</p></div>
    <form onSubmit={lookup} className="glass-card" style={{padding:'1.25rem',display:'flex',gap:'0.75rem',flexWrap:'wrap'}}><input style={{flex:'1 1 260px'}} required placeholder="Email, Phone, or Reference" value={query} onChange={e=>setQuery(e.target.value)} /><button className="btn-primary" disabled={loading}><Search size={16}/>{loading?'Searching…':'LOOK UP'}</button></form>
    {error&&<p style={{color:'#fca5a5',marginTop:'1rem'}}>{error}</p>}

    {result&&<div style={{display:'grid',gap:'1.5rem',marginTop:'2rem'}}>
      {result.payments?.map((payment:any)=><div key={payment.id} className="glass-card" style={{padding:'1.25rem',display:'flex',justifyContent:'space-between',gap:'1rem',flexWrap:'wrap'}}><div><strong>{payment.reference}</strong><div style={{color:'#9C948E',fontSize:'0.82rem'}}>{payment.entity_type} · ₦{Number(payment.amount).toLocaleString()} · {payment.status}</div></div>{payment.status!=='CONFIRMED'&&<button className="btn-secondary" onClick={()=>alreadyPaid(payment.reference,payment.entity_type,Number(payment.amount),payment.customer_phone)}><RefreshCw size={14}/> Already Paid? Verify Payment</button>}</div>)}

      {result.bookings?.map((booking:any)=><article key={booking.id} className="glass-card" style={{padding:'1.5rem'}}><div style={{display:'flex',justifyContent:'space-between',gap:'1rem',flexWrap:'wrap'}}><div><CalendarCheck size={18} color="#FCBF49"/><h3>{booking.eventType} — {booking.eventDate} {booking.eventTime}</h3><p style={{color:'#9C948E'}}>Ref {booking.reference} · {booking.paymentStatus} · {booking.bookingStatus}</p></div><strong style={{color:'#FCBF49'}}>₦{booking.finalAmount.toLocaleString()}</strong></div></article>)}

      {result.tickets?.map((ticket:any)=><article key={ticket.id} className="glass-card" style={{padding:'1.25rem',display:'grid',gridTemplateColumns:'1fr auto',gap:'1rem',alignItems:'center'}}><div><Ticket size={18} color="#FCBF49"/><h3>{ticket.event?.event_title||'Official Event Ticket'}</h3><p style={{color:'#9C948E'}}>{ticket.event?.venue_name||''} · {ticket.event?.event_date||''}</p><p><strong style={{color:'#FCBF49'}}>{ticket.ticketCode}</strong> — {ticket.checkInStatus}</p></div>{ticket.paymentStatus==='CONFIRMED'&&<div style={{background:'#fff',padding:'10px',borderRadius:'10px'}}><QRCodeSVG value={ticket.qrPayload} size={120}/></div>}</article>)}
      {(!result.payments?.length&&!result.bookings?.length&&!result.tickets?.length)&&<div className="glass-card" style={{padding:'2rem',textAlign:'center',color:'#9C948E'}}>No matching records found.</div>}
    </div>}
  </div></section><Footer/></main>;
}
