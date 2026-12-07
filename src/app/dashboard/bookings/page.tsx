'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '@/contexts/AuthProvider';
import { BookingPayment } from '@/components/BookingPayment';
import { readCloudBookings, readCloudBookingReviews, saveCloudBookingReview } from '@/lib/cloudBookings';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';
import { useT } from '@/contexts/LanguageProvider';
import { getBookings } from '@/lib/api';
import { LOCAL_SERVICE_REQUESTS_KEY, readLocalServiceRequests } from '@/lib/serviceRequestData';
import { WORKER_JOBS_STORAGE_KEY } from '@/lib/workerData';
import type { WorkerJobStatus } from '@/lib/workerData';
import { readLocalBookingReviews, saveLocalBookingReview } from '@/lib/bookingReviewData';
import type { LocalBookingReview } from '@/lib/bookingReviewData';
import { trades, workers } from '@/lib/mockData';
import { localizedText } from '@/lib/localization';
import type { ServiceRequest } from '@/lib/types';
import { CalendarDays, Clock, Star, X } from 'lucide-react';

const progressLabels = {
  accepted: { en: 'Accepted', ur: 'قبول شدہ' },
  on_the_way: { en: 'On the way', ur: 'راستے میں' },
  in_progress: { en: 'In progress', ur: 'کام جاری' },
};

type ActiveProgress = keyof typeof progressLabels;

function readBookingProgress() {
  const progress = new Map<string, ActiveProgress>();
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(WORKER_JOBS_STORAGE_KEY) || '[]');
    if (!Array.isArray(stored)) return progress;
    for (const job of stored) {
      const status: WorkerJobStatus | undefined = job?.status;
      if (
        typeof job?.sourceRequestId === 'string'
        && (status === 'accepted' || status === 'on_the_way' || status === 'in_progress')
      ) {
        progress.set(job.sourceRequestId, status);
      }
    }
  } catch {
    return progress;
  }
  return progress;
}

export default function BookingsPage() {
  const { language } = useT();
  const ur = language === 'ur';
  const { session } = useAuth();
  const customerId = session?.userId;
  const [list, setList] = useState<ServiceRequest[]>([]);
  const [progress, setProgress] = useState(new Map<string, ActiveProgress>());
  const [reviews, setReviews] = useState<LocalBookingReview[]>([]);
  const [filter, setFilter] = useState('all');
  const [reviewing, setReviewing] = useState<ServiceRequest | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [notice, setNotice] = useState('');
  const [cloudError, setCloudError] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [reviewError, setReviewError] = useState(false);

  useEffect(() => {
    let active = true;
    if (supabaseAuthEnabled) {
      if (!customerId) return;
      let loading = false;
      const refresh = async () => {
        if (loading || document.visibilityState === 'hidden') return;
        loading = true;
        try {
          const { bookings, progress } = await readCloudBookings(customerId);
          if (!active) return;
          setList(bookings);
          setProgress(progress);
          setCloudError(false);
        } catch {
          if (active) setCloudError(true);
        } finally {
          loading = false;
        }
      };

      void refresh();
      const interval = window.setInterval(refresh, 10000);
      document.addEventListener('visibilitychange', refresh);
      return () => {
        active = false;
        window.clearInterval(interval);
        document.removeEventListener('visibilitychange', refresh);
      };
    }

    let base: ServiceRequest[] = [];

    function refreshBookings() {
      const localRequests = readLocalServiceRequests();
      const localIds = new Set(localRequests.map((request) => request.id));
      setList([...localRequests, ...base.filter((request) => !localIds.has(request.id))]);
      setProgress(readBookingProgress());
    }

    function onStorage(event: StorageEvent) {
      if (event.storageArea === localStorage && (
        event.key === LOCAL_SERVICE_REQUESTS_KEY || event.key === WORKER_JOBS_STORAGE_KEY || event.key === null
      )) {
        refreshBookings();
      }
    }

    window.addEventListener('storage', onStorage);
    void getBookings('c1').then((bookings) => {
      if (!active) return;
      base = bookings;
      refreshBookings();
      setReviews(readLocalBookingReviews('c1'));
    });

    return () => {
      active = false;
      window.removeEventListener('storage', onStorage);
    };
  }, [customerId]);

  useEffect(() => {
    if (!supabaseAuthEnabled || !customerId) return;
    let active = true;
    void readCloudBookingReviews(customerId).then((stored) => {
      if (active) setReviews((current) => [...current, ...stored.filter(
        (saved) => !current.some((review) => review.bookingId === saved.bookingId),
      )]);
    }).catch(() => { if (active) setReviewError(true); });
    return () => { active = false; };
  }, [customerId]);

  const statusLabel = (status: string) => ur
    ? ({ requested: 'درخواست موصول', booked: 'کنفرم', completed: 'مکمل', cancelled: 'منسوخ' } as Record<string, string>)[status]
    : ({ requested: 'Requested', booked: 'Booked', completed: 'Completed', cancelled: 'Cancelled' } as Record<string, string>)[status];
  const filterLabel = (status: string) => ur
    ? ({ all: 'تمام', requested: 'درخواستیں', booked: 'کنفرم', completed: 'مکمل', cancelled: 'منسوخ' } as Record<string, string>)[status]
    : ({ all: 'All', requested: 'Requested', booked: 'Booked', completed: 'Completed', cancelled: 'Cancelled' } as Record<string, string>)[status];
  const filtered = list.filter((booking) => filter === 'all' || booking.status === filter);

  function openReview(booking: ServiceRequest) {
    const existing = reviews.find((review) => review.bookingId === booking.id);
    setReviewError(false);
    setReviewing(booking);
    setRating(existing?.rating ?? 0);
    setComment(existing?.comment ?? '');
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingReview || !reviewing || rating < 1 || !comment.trim()) return;
    setReviewError(false);

    const review: LocalBookingReview = {
      bookingId: reviewing.id,
      customerId: reviewing.customerId,
      workerId: reviewing.workerId,
      rating,
      comment: comment.trim(),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    let saved = review;
    setSavingReview(true);
    try {
      if (supabaseAuthEnabled) saved = await saveCloudBookingReview(review);
      else saveLocalBookingReview(review);
    } catch {
      setReviewError(true);
      return;
    } finally {
      setSavingReview(false);
    }
    setReviews((current) => [saved, ...current.filter((item) => item.bookingId !== saved.bookingId)]);
    setReviewing(null);
    setNotice(ur ? 'آپ کا جائزہ محفوظ ہوگیا۔' : 'Your review was saved.');
  }

  return <div>
    <div className="fx-page-heading"><span className="fx-eyebrow">{ur ? 'سروس ٹریکنگ' : 'SERVICE TRACKING'}</span><h1>{ur ? 'میری بکنگ' : 'My bookings'}</h1><p>{ur ? 'اپنی تمام سروس درخواستوں کا اسٹیٹس دیکھیں۔' : 'View and track all your service requests.'}</p></div>
    {cloudError && <p role="alert">{ur ? 'بکنگ لوڈ نہیں ہو سکی۔ دوبارہ کوشش کریں۔' : 'Could not load bookings. Refresh to try again.'}</p>}
    {notice && <p className="fx-review-notice" role="status">{notice}</p>}
    <div className="fx-booking-filters">{['all', 'requested', 'booked', 'completed', 'cancelled'].map((status) => <button key={status} className={filter === status ? 'active' : ''} onClick={() => setFilter(status)}>{filterLabel(status)}</button>)}</div>
    <div className="fx-bookings-list">{filtered.map((booking) => {
      const workerProgress = booking.status === 'booked' ? progress.get(booking.id) : undefined;
      const selectedWorker = workers.find((worker) => worker.id === booking.workerId);
      const review = reviews.find((item) => item.bookingId === booking.id);
      return <article className="fx-booking-detail" key={booking.id}>
        <div className="fx-booking-detail-icon"><CalendarDays size={20} /></div>
        <div className="fx-booking-detail-main"><div className="fx-booking-detail-title"><h3>{ur ? trades.find((trade) => trade.id === booking.tradeId)?.labelUr : trades.find((trade) => trade.id === booking.tradeId)?.label}</h3><span aria-live="polite" className={'fx-status ' + booking.status}>{workerProgress ? progressLabels[workerProgress][language] : statusLabel(booking.status)}</span></div>
          <p>{localizedText(language, booking.description, booking.descriptionEn, 'Request details were submitted in Urdu.')}</p>
          <div className="fx-booking-detail-meta"><span><Clock size={14} />{booking.createdAt}</span><span>#{booking.id.toUpperCase()}</span><span>{booking.area}</span>{booking.workerId && <span>{ur ? 'کاریگر' : 'Professional'}: {selectedWorker ? localizedText(language, selectedWorker.name, selectedWorker.nameEn, 'Professional') : booking.workerId}</span>}</div>
          {supabaseAuthEnabled && booking.status === 'completed' && <BookingPayment bookingId={booking.id} />}
          {review && <div className="fx-customer-review">
            <div className="fx-customer-review-rating" aria-label={ur ? String(review.rating) + ' میں سے 5 ستارے' : String(review.rating) + ' out of 5 stars'}>
              {Array.from({ length: 5 }, (_, index) => <Star key={index} size={14} fill={index < review.rating ? 'currentColor' : 'none'} />)}
              <strong>{review.rating}/5</strong>
              <span>{ur ? 'آپ کا جائزہ' : 'Your review'}</span>
            </div>
            <p>{review.comment}</p>
            <small>{review.createdAt}</small>
          </div>}
          {booking.status === 'completed' && <button type="button" className="fx-review-action" onClick={() => openReview(booking)}>
            <Star size={15} fill={review ? 'currentColor' : 'none'} />
            {review ? (ur ? 'جائزہ تبدیل کریں' : 'Edit review') : (ur ? 'جائزہ دیں' : 'Leave a review')}
          </button>}
        </div>
      </article>;
    })}</div>
    {!cloudError && filtered.length === 0 && <div className="fx-empty">{ur ? 'اس فلٹر میں کوئی بکنگ نہیں' : 'No bookings in this filter'}</div>}

    {reviewing && <div className="fx-review-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setReviewing(null); }}>
      <section className="fx-review-dialog" role="dialog" aria-modal="true" aria-labelledby="fx-review-title" aria-describedby="fx-review-description">
        <div className="fx-review-dialog-head">
          <div><span className="fx-eyebrow">{ur ? 'مکمل سروس' : 'COMPLETED SERVICE'}</span><h2 id="fx-review-title">{ur ? 'اپنے تجربے کی درجہ بندی کریں' : 'Rate your experience'}</h2></div>
          <button type="button" className="fx-review-close" aria-label={ur ? 'بند کریں' : 'Close'} onClick={() => setReviewing(null)}><X size={18} /></button>
        </div>
        <p id="fx-review-description" className="fx-review-dialog-copy">{ur ? 'آپ کی رائے دوسروں کو بہتر کاریگر منتخب کرنے میں مدد دیتی ہے۔' : 'Your feedback helps others choose a professional.'}</p>
        <form className="fx-review-form" onSubmit={submitReview}>
          <label>{ur ? 'آپ کی ریٹنگ' : 'Your rating'}</label>
          <div className="fx-review-stars">
            {Array.from({ length: 5 }, (_, index) => {
              const value = index + 1;
              return <button key={value} type="button" aria-label={ur ? String(value) + ' میں سے 5 ستارے' : String(value) + ' out of 5 stars'} aria-pressed={rating === value} onClick={() => setRating(value)}>
                <Star size={29} fill={value <= rating ? 'currentColor' : 'none'} />
              </button>;
            })}
            <span>{rating > 0 ? String(rating) + '/5' : (ur ? 'ریٹنگ منتخب کریں' : 'Select a rating')}</span>
          </div>
          <label htmlFor="fx-review-comment">{ur ? 'آپ کا جائزہ' : 'Your review'}</label>
          <textarea id="fx-review-comment" value={comment} onChange={(event) => setComment(event.target.value)} maxLength={500} required rows={4} autoFocus placeholder={ur ? 'سروس کے بارے میں اپنا تجربہ لکھیں…' : 'Tell us about your service experience…'} />
          <div className="fx-review-form-foot"><span>{supabaseAuthEnabled ? '' : (ur ? 'آپ کا جائزہ صرف اسی ڈیوائس پر محفوظ ہوگا۔' : 'Your review is stored on this device only.')}</span><small>{comment.length}/500</small></div>
          {reviewError && <p role="alert">{ur ? 'جائزہ محفوظ نہیں ہو سکا۔ دوبارہ کوشش کریں۔' : 'Could not save review. Try again.'}</p>}
          <button type="submit" className="fx-primary-btn" disabled={savingReview || rating < 1 || !comment.trim()}>{ur ? 'جائزہ محفوظ کریں' : 'Save review'}</button>
        </form>
      </section>
    </div>}
  </div>;
}
