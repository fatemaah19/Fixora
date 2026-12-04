'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowUpLeft, ArrowLeft, Plus, Wrench, Zap, Droplets, Snowflake, Hammer, CalendarDays, CheckCircle2, ShieldCheck, type LucideIcon } from 'lucide-react';
import { useT } from '@/contexts/LanguageProvider';
import { useAuth } from '@/contexts/AuthProvider';
import { readCloudBookings } from '@/lib/cloudBookings';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';
import { getBookings } from '@/lib/api';
import { readLocalServiceRequests } from '@/lib/serviceRequestData';
import { customers, trades } from '@/lib/mockData';
import { localizedText } from '@/lib/localization';
import type { ServiceRequest } from '@/lib/types';
const tradeIcons: Record<string, LucideIcon>={electrician:Zap,ac:Snowflake,plumber:Droplets,carpenter:Hammer};
const tradeColors: Record<string,string>={electrician:'#FFC35A',ac:'#53D9F7',plumber:'#62B7FF',carpenter:'#D1A5FF'};
export default function DashboardPage(){
 const { language } = useT();
 const { session } = useAuth();
 const ur = language === 'ur';
 const customerId = supabaseAuthEnabled ? session?.userId : 'c1';
 const [overview, setOverview] = useState<{ customerId: string; bookings: ServiceRequest[]; demoName?: string; error?: boolean }>();
 const currentOverview = overview?.customerId === customerId ? overview : undefined;
 const bookings = currentOverview?.bookings ?? [];
 const demoName = currentOverview?.demoName ?? customers[0].name;
 const displayName = supabaseAuthEnabled
   ? session?.displayName
   : localizedText(language, demoName, customers.find((customer) => customer.name === demoName)?.nameEn, 'there');

 useEffect(() => {
   if (!customerId) return;
   let active = true;
   async function loadOverview(id: string) {
     try {
       if (supabaseAuthEnabled) {
         const result = await readCloudBookings(id);
         if (active) setOverview({ customerId: id, bookings: result.bookings });
       } else {
         const base = await getBookings(id);
         const local = readLocalServiceRequests();
         const demoName = localStorage.getItem('fixora-customer-name') ?? undefined;
         const bookings = [...local, ...base.filter(item => !local.some(request => request.id === item.id))];
         if (active) setOverview({ customerId: id, bookings, demoName });
       }
     } catch {
       if (active) setOverview({ customerId: id, bookings: [], error: true });
     }
   }
   void loadOverview(customerId);
   return () => { active = false; };
 }, [customerId]);

 const status = (value: ServiceRequest['status']) => (ur
   ? { requested: 'درخواست موصول', booked: 'بکنگ کنفرم', completed: 'مکمل', cancelled: 'منسوخ' }[value]
   : { requested: 'Requested', booked: 'Booked', completed: 'Completed', cancelled: 'Cancelled' }[value]);
 const current=bookings.filter(b=>b.status==='booked'||b.status==='requested'); const done=bookings.filter(b=>b.status==='completed');
 return <div className="fx-dashboard-home">
  <section className="fx-welcome"><div><span className="fx-eyebrow">{ur?'آپ کا گھر، ہماری ذمہ داری':'YOUR HOME, OUR CARE'}</span><h1>{displayName ? (ur ? `خوش آمدید، ${displayName}!` : `Welcome back, ${displayName}!`) : (ur ? 'خوش آمدید!' : 'Welcome back!')}</h1><p>{ur?'گھر کی مرمت اور دیکھ بھال، اب پہلے سے آسان۔':'Home repairs and maintenance, made simple.'}</p><Link className="fx-primary-btn" href="/dashboard/request"><Plus size={18}/>{ur?'نئی سروس کی درخواست':'Request a service'}</Link></div><div className="fx-welcome-art"><div className="fx-house-glow"/><div className="fx-house"><div className="fx-roof"/><div className="fx-house-body"><div className="fx-window left"/><div className="fx-door"/><div className="fx-window right"/></div></div><div className="fx-floating-tool"><Wrench size={25}/></div><div className="fx-floating-shield"><ShieldCheck size={23}/></div></div></section>
  <div className="fx-section-head"><div><h2>{ur?'آپ کو کس سروس کی ضرورت ہے؟':'What do you need help with?'}</h2><p>{ur?'اپنی ضرورت کی سروس منتخب کریں':'Choose a service to get started'}</p></div><Link href="/dashboard/workers" className="fx-text-link">{ur?'تمام سروسز':'View all services'} <ArrowLeft size={16}/></Link></div>
  <div className="fx-services-grid">{trades.map(t=>{const Icon=tradeIcons[t.id];return <Link href={`/dashboard/workers?trade=${t.id}`} className="fx-service-card" key={t.id}><div className="fx-service-icon" style={{color:tradeColors[t.id],background:`${tradeColors[t.id]}15`,borderColor:`${tradeColors[t.id]}30`}}><Icon size={23}/></div><h3>{ur?t.labelUr:t.label}</h3><p>{ur?'ماہر کاریگر دستیاب':'Verified professionals'}</p><span className="fx-card-arrow"><ArrowUpLeft size={16}/></span></Link>})}</div>
  <div className="fx-stats-grid"><div className="fx-stat-card"><div className="fx-stat-icon blue"><CalendarDays size={19}/></div><div><span>{ur?'فعال بکنگ':'Active bookings'}</span><strong>{current.length}</strong></div></div><div className="fx-stat-card"><div className="fx-stat-icon green"><CheckCircle2 size={19}/></div><div><span>{ur?'مکمل سروسز':'Completed services'}</span><strong>{done.length}</strong></div></div><div className="fx-stat-card"><div className="fx-stat-icon purple"><ShieldCheck size={19}/></div><div><span>{ur?'محفوظ سروس':'Trusted service'}</span><strong>{ur?'FIXORA':'FIXORA'}</strong></div></div></div>
  <div className="fx-lower-grid"><section className="fx-panel"><div className="fx-section-head compact"><div><h2>{ur?'حالیہ بکنگ':'Recent bookings'}</h2><p>{ur?'اپنی سروسز کا اسٹیٹس دیکھیں':'Track the status of your services'}</p></div><Link href="/dashboard/bookings" className="fx-text-link">{ur?'سب دیکھیں':'View all'} <ArrowLeft size={15}/></Link></div>{bookings.length===0?<div className="fx-empty"><CalendarDays/><p>{currentOverview?.error ? (ur ? 'بکنگ لوڈ نہیں ہو سکی۔' : 'Could not load bookings.') : currentOverview ? (ur ? 'ابھی کوئی بکنگ نہیں' : 'No bookings yet') : (ur ? 'بکنگ لوڈ ہو رہی ہے…' : 'Loading bookings…')}</p></div>:bookings.slice(0,3).map(b=><div className="fx-booking-row" key={b.id}><div className="fx-booking-avatar"><Wrench size={18}/></div><div className="fx-booking-info"><strong>{ur?trades.find(t=>t.id===b.tradeId)?.labelUr:trades.find(t=>t.id===b.tradeId)?.label}</strong><span>{localizedText(language, b.description, b.descriptionEn, 'Request details were submitted in Urdu.')}</span><small>{b.createdAt}</small></div><span className={`fx-status ${b.status}`}>{status(b.status)}</span></div>)}</section>
  <section className="fx-panel fx-passport-promo"><div className="fx-passport-head"><div className="fx-passport-icon"><ShieldCheck size={22}/></div><span>{ur?'ہوم پاسپورٹ':'HOME PASSPORT'}</span></div><h2>{ur?'اپنے گھر کا مکمل ریکارڈ محفوظ رکھیں':'Keep your home history in one place'}</h2><p>{ur?'گھر کے کام، کاریگر اور میعاد کا ریکارڈ ایک جگہ محفوظ کریں۔':'Keep service dates, providers, and expiry records in one place.'}</p><Link href="/dashboard/passport" className="fx-secondary-btn">{ur?'ہوم پاسپورٹ کھولیں':'Open Home Passport'} <ArrowLeft size={16}/></Link><div className="fx-passport-decoration"><ShieldCheck size={74}/></div></section></div>
 </div>
}
