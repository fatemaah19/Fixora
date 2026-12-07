'use client';
import { useState } from 'react';
import { useT } from '@/contexts/LanguageProvider';
import { trades, areas } from '@/lib/mockData';
import type { TradeId } from '@/lib/types';
import { createCloudBooking } from '@/lib/cloudBookings';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';
import { saveLocalServiceRequest } from '@/lib/serviceRequestData';
import { ArrowRight, ArrowLeft, UploadCloud, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
async function preparePhoto(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Image processing unavailable');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.75);
  } finally {
    image.close();
  }
}

export default function RequestPage(){const {language}=useT();const ur=language==='ur';const [trade,setTrade]=useState('');const [description,setDescription]=useState('');const [area,setArea]=useState('');const [phone,setPhone]=useState('');const [photos,setPhotos]=useState<File[]>([]);const [sent,setSent]=useState(false);
 const [saving, setSaving] = useState(false);
 const [error, setError] = useState('');
 async function submit(event: React.FormEvent) {
   event.preventDefault();
   if (!trade || !description.trim() || !area || saving) return;
   setError('');
   if (photos.length > 3 || photos.some((photo) => !['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 10 * 1024 * 1024)) {
     setError(ur ? 'زیادہ سے زیادہ ۳ JPG، PNG یا WebP تصاویر منتخب کریں۔ ہر تصویر ۱۰ ایم بی تک ہو سکتی ہے۔' : 'Choose up to 3 JPG, PNG or WebP images, up to 10 MB each.');
     return;
   }
   setSaving(true);
   try {
     const images = await Promise.all(photos.map(preparePhoto));
     if (supabaseAuthEnabled) {
       await createCloudBooking({ tradeId: trade as TradeId, description, area }, images);
     } else saveLocalServiceRequest({
       id: `local-${crypto.randomUUID()}`,
       customerId: 'c1',
       tradeId: trade as TradeId,
       description,
       descriptionEn: ur ? undefined : description,
       area,
       phone: phone.trim() || undefined,
       status: 'requested',
       createdAt: new Date().toISOString().slice(0, 10),
       photos: images.length ? images : undefined,
     });
     setSent(true);
   } catch {
     setError(ur ? 'درخواست محفوظ نہیں ہوئی۔ تصاویر بدل کر یا ہٹا کر دوبارہ کوشش کریں۔' : 'Could not save the request. Try again with different or fewer photos.');
   } finally {
     setSaving(false);
   }
 }
 if(sent)return <div className="fx-form-wrap"><div className="fx-success-card"><div className="fx-success-icon"><CheckCircle2 size={38}/></div><h1>{ur?'درخواست موصول ہوگئی!':'Request received!'}</h1><p>{ur?'آپ کی درخواست محفوظ کر لی گئی ہے۔ اب آپ کاریگر تلاش کر سکتے ہیں یا اپنی درخواست دیکھ سکتے ہیں۔':'Your request has been saved. You can now browse professionals or track your request.'}</p><div className="fx-success-actions"><Link className="fx-primary-btn" href="/dashboard/workers">{ur?'کاریگر تلاش کریں':'Find professionals'}</Link><Link className="fx-secondary-btn" href="/dashboard/bookings">{ur?'میری بکنگ':'My bookings'}</Link></div></div></div>;
 return <div className="fx-form-wrap"><div className="fx-page-heading"><span className="fx-eyebrow">{ur?'نئی درخواست':'NEW SERVICE REQUEST'}</span><h1>{ur?'اپنی مرمت کی تفصیل بتائیں':'Tell us what needs fixing'}</h1><p>{ur?'چند تفصیلات دیں تاکہ ہم آپ کی بہتر رہنمائی کر سکیں۔':'Share a few details so we can help you find the right professional.'}</p></div><form className="fx-panel fx-form" onSubmit={submit}><div className="fx-form-section"><label className="fx-label">{ur?'سروس کی قسم منتخب کریں':'Select service type'} <b>*</b></label><div className="fx-trade-choice">{trades.map(t=><button type="button" key={t.id} onClick={()=>setTrade(t.id)} className={`fx-trade-option ${trade===t.id?'selected':''}`}><span>{t.id==='electrician'?'⚡':t.id==='ac'?'❄️':t.id==='plumber'?'💧':'🪚'}</span><strong>{ur?t.labelUr:t.label}</strong></button>)}</div></div><div className="fx-form-section"><label className="fx-label">{ur?'مسئلے کی تفصیل':'Describe the problem'} <b>*</b></label><textarea className="form-input fx-textarea" rows={5} placeholder={ur?'مثلاً کمرے کا پنکھا چل نہیں رہا...':'e.g. The ceiling fan in my room is not working...'} value={description} onChange={e=>setDescription(e.target.value)} required/><small className="fx-hint">{ur?'تفصیل سے لکھنے سے کاریگر کو مسئلہ سمجھنے میں مدد ملے گی۔':'A clear description helps professionals understand the issue.'}</small></div><div className="fx-form-grid"><div className="fx-form-section"><label className="fx-label">{ur?'علاقہ':'Area'} <b>*</b></label><select className="form-input" value={area} onChange={e=>setArea(e.target.value)} required><option value="">{ur?'اپنا علاقہ منتخب کریں':'Select your area'}</option>{areas.map(a=><option key={a}>{a}</option>)}</select></div>{!supabaseAuthEnabled && <div className="fx-form-section"><label className="fx-label">{ur?'فون نمبر (اختیاری)':'Phone (optional)'}</label><input className="form-input" placeholder="03XX XXXXXXX" value={phone} onChange={e=>setPhone(e.target.value)}/></div>}</div><div className="fx-form-section"><label className="fx-label">{ur?'تصاویر شامل کریں (اختیاری)':'Add photos (optional)'}</label><label className="fx-upload-box"><UploadCloud size={23}/><strong>{ur?'تصاویر منتخب کرنے کے لیے کلک کریں':'Click to upload photos'}</strong><span>{ur?'زیادہ سے زیادہ ۳ JPG، PNG یا WebP تصاویر۔ ہر تصویر ۱۰ ایم بی تک۔':'Up to 3 JPG, PNG or WebP photos, 10 MB each'}</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={saving} onChange={e=>{setPhotos(Array.from(e.target.files||[]));setError('')}}/></label>{photos.length>0&&<p className="fx-file-count">{photos.length} {ur?'تصاویر منتخب':'photo(s) selected'}</p>}</div>{error && <p className="fx-hint text-red-300" role="alert">{error}</p>}<div className="fx-form-footer"><p>{ur?'* لازمی معلومات':'* Required fields'}</p><button className="fx-primary-btn" type="submit" disabled={saving||!trade||!description.trim()||!area}>{saving ? (ur ? 'محفوظ ہو رہی ہے…' : 'Saving…') : (ur ? 'درخواست جمع کروائیں' : 'Submit request')} {ur?<ArrowLeft size={17}/>:<ArrowRight size={17}/>}</button></div></form></div>}
