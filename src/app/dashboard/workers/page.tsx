'use client';

import Link from 'next/link';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';
import { useEffect, useState } from 'react';
import { useT } from '@/contexts/LanguageProvider';
import { getRankedWorkers } from '@/lib/api';
import { saveLocalServiceRequest } from '@/lib/serviceRequestData';
import { readLocalWorkerReviews } from '@/lib/bookingReviewData';
import type { WorkerReview } from '@/lib/bookingReviewData';
import { trades } from '@/lib/mockData';
import type { Worker, TradeId } from '@/lib/types';
import { readProfessionals } from '@/lib/workerDirectory';
import { localizedText } from '@/lib/localization';
import { Star, MapPin, BriefcaseBusiness, MessageCircle, CalendarCheck, Search, ShieldCheck, X } from 'lucide-react';

const ali: Worker = {
  id: 'ali-electrician',
  name: 'Ø¹Ù„ÛŒ',
  nameEn: 'Ali',
  tradeId: 'electrician',
  status: 'approved',
  rating: 5,
  reviews: 1,
  avatar: 'A',
  bio: 'Ù¾Ù†Ú©Ú¾Û’ Ú©ÛŒ Ù…Ø±Ù…Øª',
  bioEn: 'Fan repair',
  phone: '',
  whatsapp: '',
  area: '',
  experience: -1,
};

function ratingSummary(worker: Worker, reviews: WorkerReview[]) {
  const writtenReviews = reviews.filter((review) => review.workerId === worker.id);
  const count = worker.reviews + writtenReviews.length;
  const totalScore = worker.rating * worker.reviews + writtenReviews.reduce((total, review) => total + review.rating, 0);
  return {
    score: count ? totalScore / count : worker.rating,
    count,
    writtenReviews: writtenReviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

export default function WorkersPage() {
  const { language } = useT();
  const ur = language === 'ur';
  const displayName = (worker: Worker) => localizedText(language, worker.name, worker.nameEn, 'Professional');
  const displayBio = (worker: Worker) => localizedText(language, worker.bio, worker.bioEn, 'Profile details are available in Urdu.');
  const [trade, setTrade] = useState<TradeId | 'all'>('all');
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [reviews, setReviews] = useState<WorkerReview[]>([]);
  const [search, setSearch] = useState('');
  const [booking, setBooking] = useState<Worker | null>(null);
  const [reviewsWorker, setReviewsWorker] = useState<Worker | null>(null);
  const [confirmed, setConfirmed] = useState('');

  useEffect(() => {
    let cancelled = false;
    const loadWorkers = trade === 'all'
      ? Promise.all(trades.map((item) => getRankedWorkers(item.id))).then((lists) => lists.flat())
      : getRankedWorkers(trade);

    const liveWorkers = supabaseAuthEnabled ? readProfessionals().catch(() => null) : Promise.resolve(null);
    void Promise.all([loadWorkers, liveWorkers]).then(([list, live]) => {
      if (!cancelled) {
        const savedReviews = readLocalWorkerReviews();
        setReviews(savedReviews);
        const profiles: Worker[] = live ? live.filter(worker => trade === 'all' || worker.trade === trade).map(worker => ({
          ...ali, id: 'cloud-' + worker.id, name: worker.name, nameEn: worker.name, tradeId: worker.trade,
          avatar: worker.name.slice(0, 1).toUpperCase(), rating: worker.rating, reviews: worker.reviews,
          whatsapp: worker.whatsapp ?? '', experience: worker.experience_years ?? -1,
          bio: worker.name === 'Ali' && worker.trade === 'electrician' ? ali.bio : '',
          bioEn: worker.name === 'Ali' && worker.trade === 'electrician' ? ali.bioEn : '',
        })) : supabaseAuthEnabled && (trade === 'all' || trade === ali.tradeId) ? [ali] : [];
        const directory = [...profiles, ...list];
        setWorkers([...directory].sort((a, b) => ratingSummary(b, savedReviews).score - ratingSummary(a, savedReviews).score));
      }
    });
    return () => { cancelled = true; };
  }, [trade]);

  const normalizedSearch = search.trim().toLowerCase();
  const filtered = workers.filter((worker) =>
    worker.name.toLowerCase().includes(normalizedSearch)
    || displayName(worker).toLowerCase().includes(normalizedSearch)
    || displayBio(worker).toLowerCase().includes(normalizedSearch)
    || worker.area.toLowerCase().includes(normalizedSearch),
  );
  const selectedRating = reviewsWorker ? ratingSummary(reviewsWorker, reviews) : null;

  const book = (worker: Worker) => {
    const description = ur
      ? 'Ù¾Ø±ÙˆÙÛŒØ´Ù†Ù„ Ù¾Ø±ÙˆÙØ§Ø¦Ù„ Ø³Û’ Ø¨Ú©Ù†Ú¯ Ú©ÛŒ Ø¯Ø±Ø®ÙˆØ§Ø³ØªÛ”'
      : 'Booking request from a professional profile.';
    saveLocalServiceRequest({
      id: 'local-' + Date.now(),
      customerId: 'c1',
      workerId: worker.id,
      tradeId: worker.tradeId,
      description,
      descriptionEn: ur ? undefined : description,
      area: worker.area,
      status: 'requested',
      createdAt: new Date().toISOString().slice(0, 10),
    });
    setConfirmed(displayName(worker));
    setBooking(null);
  };

  return <div>
    <div className="fx-page-heading">
      <span className="fx-eyebrow">{ur ? 'Ù…Ø§ÛØ± Ú©Ø§Ø±ÛŒÚ¯Ø±' : 'PROFESSIONALS'}</span>
      <h1>{ur ? 'Ø§Ù¾Ù†Û’ Ù„ÛŒÛ’ Ø¨ÛØªØ±ÛŒÙ† Ú©Ø§Ø±ÛŒÚ¯Ø± ØªÙ„Ø§Ø´ Ú©Ø±ÛŒÚº' : 'Find the right professional'}</h1>
      <p>{ur ? 'Ø±ÛŒÙ¹Ù†Ú¯ØŒ ØªØ¬Ø±Ø¨Û’ Ø§ÙˆØ± Ø¹Ù„Ø§Ù‚Û’ Ú©Û’ Ù…Ø·Ø§Ø¨Ù‚ Ù…Ø§ÛØ±ÛŒÙ† Ù…Ù†ØªØ®Ø¨ Ú©Ø±ÛŒÚºÛ”' : 'Browse trusted professionals by trade, rating, and area.'}</p>
    </div>

    <div className="fx-worker-toolbar">
      <div className="fx-search">
        <Search size={17} />
        <input
          aria-label={ur ? 'Ù†Ø§Ù… ÛŒØ§ Ø¹Ù„Ø§Ù‚Û ØªÙ„Ø§Ø´ Ú©Ø±ÛŒÚº' : 'Search name or area'}
          placeholder={ur ? 'Ù†Ø§Ù… ÛŒØ§ Ø¹Ù„Ø§Ù‚Û ØªÙ„Ø§Ø´ Ú©Ø±ÛŒÚº' : 'Search name or area'}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <div className="fx-trade-tabs">
        <button type="button" className={trade === 'all' ? 'active' : ''} onClick={() => setTrade('all')}>{ur ? 'ØªÙ…Ø§Ù…' : 'All'}</button>
        {trades.map((item) => <button type="button" key={item.id} className={trade === item.id ? 'active' : ''} onClick={() => setTrade(item.id)}>{ur ? item.labelUr : item.label}</button>)}
      </div>
    </div>

    {confirmed && <div className="fx-inline-success" role="status" aria-live="polite">âœ“ {ur ? 'Ø¨Ú©Ù†Ú¯ Ø¯Ø±Ø®ÙˆØ§Ø³Øª Ø¨Ú¾ÛŒØ¬ Ø¯ÛŒ Ú¯Ø¦ÛŒ: ' : 'Booking request sent to: '}{confirmed}</div>}

    <div className="fx-workers-grid">
      {filtered.map((worker) => {
        const summary = ratingSummary(worker, reviews);
        const cloudWorker = worker.id === ali.id || worker.id.startsWith('cloud-');
        return <article className="fx-worker-card" key={worker.id}>
          <div className="fx-worker-top">
            <div className="fx-worker-avatar">{worker.avatar}</div>
            <div className="fx-worker-card-rating">
              <div className="fx-worker-rating" aria-label={ur ? String(summary.score.toFixed(1)) + 'ØŒ ' + String(summary.count) + ' Ø±ÛŒÙ¹Ù†Ú¯Ø²' : String(summary.score.toFixed(1)) + ', ' + String(summary.count) + ' ratings'}>
                <Star size={14} fill="currentColor" /> <strong>{summary.score.toFixed(1)}</strong> <small>({summary.count})</small>
              </div>
              {summary.writtenReviews.length > 0 && <button type="button" className="fx-worker-review-open" onClick={() => setReviewsWorker(worker)}>
                <MessageCircle size={12} />{ur ? 'Ø¬Ø§Ø¦Ø²Û’ Ø¯ÛŒÚ©Ú¾ÛŒÚº' : 'View reviews'}
              </button>}
            </div>
          </div>
          <h3 className="text-base font-extrabold leading-snug">{displayName(worker)}</h3>
          <span className="fx-worker-trade">{ur ? trades.find((item) => item.id === worker.tradeId)?.labelUr : trades.find((item) => item.id === worker.tradeId)?.label}</span>
          <p className="fx-worker-bio">{displayBio(worker)}</p>
          <div className="fx-worker-meta">
            {cloudWorker && worker.experience < 0
              ? <span><ShieldCheck size={15} />{ur ? 'Ù…Ù†Ø¸ÙˆØ± Ø´Ø¯Û Ú©Ø§Ø±ÛŒÚ¯Ø±' : 'Approved professional'}</span>
              : <>
                <span><BriefcaseBusiness size={15} />{worker.experience} {ur ? 'Ø³Ø§Ù„ ØªØ¬Ø±Ø¨Û' : 'years experience'}</span>
                {worker.area && <span><MapPin size={15} />{worker.area}</span>}
              </>}
          </div>
          <div className="fx-worker-card-actions">
            {cloudWorker
              ? <Link href="/dashboard/request" className={worker.whatsapp ? 'fx-secondary-btn' : 'fx-secondary-btn col-span-2'}><CalendarCheck size={16} />{ur ? 'Ø³Ø±ÙˆØ³ Ú©ÛŒ Ø¯Ø±Ø®ÙˆØ§Ø³Øª' : 'Request a service'}</Link>
              : <button type="button" className="fx-secondary-btn" onClick={() => setBooking(worker)}><CalendarCheck size={16} />{ur ? 'Ø¨Ú© Ú©Ø±ÛŒÚº' : 'Book'}</button>}
            {worker.whatsapp && <a className="fx-whatsapp-btn" href={'https://wa.me/92' + worker.whatsapp.replace(/^0/, '')} target="_blank" rel="noreferrer">
                  <MessageCircle size={16} />{ur ? 'ÙˆØ§Ù¹Ø³ Ø§ÛŒÙ¾' : 'WhatsApp'}
                </a>}
          </div>
        </article>;
      })}
    </div>

    {filtered.length === 0 && <div className="fx-empty">{ur ? 'Ú©ÙˆØ¦ÛŒ Ú©Ø§Ø±ÛŒÚ¯Ø± Ù†ÛÛŒÚº Ù…Ù„Ø§' : 'No professionals found'}</div>}

    {reviewsWorker && selectedRating && <div className="fx-professional-reviews-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setReviewsWorker(null); }}>
      <section className="fx-professional-reviews-dialog" role="dialog" aria-modal="true" aria-labelledby="fx-professional-reviews-title">
        <div className="fx-professional-reviews-head">
          <div><span className="fx-eyebrow">{ur ? 'Ú©Ø³Ù¹Ù…Ø± Ú©ÛŒ Ø±Ø§Ø¦Û’' : 'CUSTOMER FEEDBACK'}</span><h2 id="fx-professional-reviews-title">{displayName(reviewsWorker)}</h2><p>{ur ? 'Ø§Ø³ Ú©Ø§Ø±ÛŒÚ¯Ø± Ú©Û’ ØªØµØ¯ÛŒÙ‚ Ø´Ø¯Û Ù…Ú©Ù…Ù„ Ú©Ø§Ù…ÙˆÚº Ú©Û’ Ø¬Ø§Ø¦Ø²Û’' : 'Reviews from completed services for this professional'}</p></div>
          <button type="button" className="fx-review-close" aria-label={ur ? 'Ø¨Ù†Ø¯ Ú©Ø±ÛŒÚº' : 'Close'} onClick={() => setReviewsWorker(null)}><X size={18} /></button>
        </div>
        <div className="fx-professional-rating-summary">
          <Star size={20} fill="currentColor" />
          <strong>{selectedRating.score.toFixed(1)}</strong>
          <span>{ur ? 'ØªÙ…Ø§Ù… Ø±ÛŒÙ¹Ù†Ú¯Ø²' : 'overall rating'}</span>
          <small>{ur ? String(selectedRating.count) + ' Ø±ÛŒÙ¹Ù†Ú¯Ø²' : String(selectedRating.count) + ' ratings'}</small>
        </div>
        <p className="fx-professional-reviews-note">{ur ? 'Ø§Ø³ Ù…Ø¬Ù…ÙˆØ¹ÛŒ Ø§Ø³Ú©ÙˆØ± Ù…ÛŒÚº ÚˆÛŒÙ…Ùˆ Ø±ÛŒÙ¹Ù†Ú¯Ø² Ø§ÙˆØ± Ø§Ø³ ÚˆÛŒÙˆØ§Ø¦Ø³ Ù¾Ø± Ù…Ø­ÙÙˆØ¸ Ù†Ø¦Û’ Ø¬Ø§Ø¦Ø²Û’ Ø´Ø§Ù…Ù„ ÛÛŒÚºÛ”' : 'The overall score combines demo ratings with new reviews saved on this device.'}</p>
        <div className="fx-professional-review-list">
          {selectedRating.writtenReviews.map((review) => <article className="fx-professional-review" key={review.bookingId}>
            <div><span className="fx-professional-review-stars"><Star size={13} fill="currentColor" />{review.rating}/5</span><time dateTime={review.createdAt}>{review.createdAt}</time></div>
            <p dir="auto">{review.comment}</p>
          </article>)}
        </div>
      </section>
    </div>}

    {booking && <div className="fx-modal-backdrop" onClick={() => setBooking(null)}>
      <div
        className="fx-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="fx-modal-close" aria-label={ur ? 'Ø¨Ù†Ø¯ Ú©Ø±ÛŒÚº' : 'Close'} onClick={() => setBooking(null)}>Ã—</button>
        <div className="fx-modal-avatar">{booking.avatar}</div>
        <h2 id="booking-dialog-title">{ur ? 'Ø¨Ú©Ù†Ú¯ Ú©ÛŒ Ø¯Ø±Ø®ÙˆØ§Ø³Øª' : 'Request booking'}</h2>
        <p>{displayName(booking)} Â· {ur ? trades.find((item) => item.id === booking.tradeId)?.labelUr : trades.find((item) => item.id === booking.tradeId)?.label}</p>
        <div className="fx-booking-note">{ur ? 'ÛŒÛ Ø§ÛŒÚ© ÚˆÛŒÙ…Ùˆ Ø¯Ø±Ø®ÙˆØ§Ø³Øª ÛÛ’Û” Ú©Ø§Ø±ÛŒÚ¯Ø± Ú©Ùˆ Ø¨Ú©Ù†Ú¯ Ú©ÛŒ Ø¯Ø±Ø®ÙˆØ§Ø³Øª Ø¨Ú¾ÛŒØ¬Ù†Û’ Ú©Û’ Ù„ÛŒÛ’ ØªØµØ¯ÛŒÙ‚ Ú©Ø±ÛŒÚºÛ”' : 'This is a demo booking request. Confirm to send your request to this professional.'}</div>
        <button type="button" className="fx-primary-btn full" onClick={() => book(booking)}>{ur ? 'Ø¨Ú©Ù†Ú¯ Ú©ÛŒ Ø¯Ø±Ø®ÙˆØ§Ø³Øª Ø¨Ú¾ÛŒØ¬ÛŒÚº' : 'Send booking request'}</button>
      </div>
    </div>}
  </div>;
}
