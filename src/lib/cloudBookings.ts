import type { LocalBookingReview } from './bookingReviewData';
import type { WorkerAvailableJob, WorkerJob } from './workerData';
import { getSupabaseBrowserClient } from './supabaseBrowser';
import type { BookingStatus, ServiceRequest, TradeId } from './types';

type Progress = 'accepted' | 'on_the_way' | 'in_progress';
type CloudBooking = {
  id: string;
  customer_id: string;
  worker_id: string | null;
  trade: TradeId;
  description: string;
  area: string;
  status: BookingStatus | 'on_the_way' | 'in_progress';
  created_at: string;
};

export async function createCloudBooking(
  request: Pick<ServiceRequest, 'tradeId' | 'description' | 'area'>,
  photos: string[],
) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error('Cloud booking is unavailable');

  const id = crypto.randomUUID();
  const { error } = await client.from('bookings').insert({
    id,
    trade: request.tradeId,
    description: request.description,
    area: request.area,
  });
  if (error) throw error;

  const bucket = client.storage.from('booking-photos');
  const paths = photos.map((_, index) => `${id}/${index + 1}.jpg`);
  try {
    for (const [index, photo] of photos.entries()) {
      const image = await (await fetch(photo)).blob();
      const result = await bucket.upload(paths[index], image, { contentType: 'image/jpeg' });
      if (result.error) throw result.error;
    }
  } catch (error) {
    if (paths.length) await bucket.remove(paths);
    throw error;
  }

  const published = await client.rpc('advance_booking', { booking_id: id, expected_status: 'draft' });
  if (!published.error) return;

  // A retry after a lost response should not create a second visible request.
  const current = await client.from('bookings').select('status').eq('id', id).single();
  if (current.data && current.data.status !== 'draft') return;
  if (current.data?.status === 'draft' && paths.length) await bucket.remove(paths);
  throw published.error;
}

export async function readCloudBookings(customerId: string) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error('Cloud booking is unavailable');

  const { data, error } = await client.from('bookings')
    .select('id,customer_id,worker_id,trade,description,area,status,created_at')
    .eq('customer_id', customerId)
    .neq('status', 'draft')
    .order('created_at', { ascending: false })
    .returns<CloudBooking[]>();
  if (error) throw error;

  const progress = new Map<string, Progress>();
  const bookings: ServiceRequest[] = data.map((row) => {
    let status: BookingStatus = 'booked';
    if (row.status === 'on_the_way' || row.status === 'in_progress') {
      progress.set(row.id, row.status);
    } else {
      status = row.status;
      if (status === 'booked') progress.set(row.id, 'accepted');
    }

    return {
      id: row.id,
      customerId: row.customer_id,
      tradeId: row.trade,
      description: row.description,
      descriptionEn: row.description,
      area: row.area,
      status,
      createdAt: row.created_at.slice(0, 10),
    };
  });
  return { bookings, progress };
}

function requireCloudClient() {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error('Cloud booking is unavailable');
  return client;
}

export async function readCloudWorkerRequests(): Promise<WorkerAvailableJob[]> {
  const { data, error } = await requireCloudClient().from('bookings')
    .select('id,trade,description,area,created_at').eq('status', 'requested')
    .order('created_at', { ascending: false })
    .returns<Pick<CloudBooking, 'id' | 'trade' | 'description' | 'area' | 'created_at'>[]>();
  if (error) throw error;
  return data.map((row) => ({
    id: row.id, sourceRequestId: row.id, trade: row.trade, title: 'New service request',
    description: row.description, descriptionEn: row.description, area: row.area,
    customer: 'Customer', distance: '', price: '', time: row.created_at.slice(0, 10), appointmentTime: '',
  }));
}

export async function readCloudWorkerJobs(workerId: string): Promise<WorkerJob[]> {
  const { data, error } = await requireCloudClient().from('bookings')
    .select('id,trade,description,area,status').eq('worker_id', workerId)
    .in('status', ['booked', 'on_the_way', 'in_progress', 'completed'])
    .order('created_at', { ascending: false })
    .returns<(Pick<CloudBooking, 'id' | 'trade' | 'description' | 'area'> & {
      status: 'booked' | 'on_the_way' | 'in_progress' | 'completed';
    })[]>();
  if (error) throw error;
  return data.map((row) => ({
    id: row.id, sourceRequestId: row.id, trade: row.trade, title: 'New service request',
    description: row.description, descriptionEn: row.description, area: row.area,
    customer: 'Customer', price: '', time: 'To be arranged',
    status: row.status === 'booked' ? 'accepted' : row.status,
  }));
}

export async function advanceCloudBooking(id: string, expectedStatus: 'requested' | 'booked' | 'on_the_way' | 'in_progress') {
  const { error } = await requireCloudClient().rpc('advance_booking', {
    booking_id: id, expected_status: expectedStatus,
  });
  if (error) throw error;
}

export async function downloadCloudBookingPhotos(id: string) {
  const bucket = requireCloudClient().storage.from('booking-photos');
  const { data: files, error } = await bucket.list(id);
  if (error) throw error;
  const photos = files.filter(({ name }) => /^[1-3]\.jpg$/.test(name));
  return await Promise.all(photos.map(async ({ name }) => {
    const { data, error: downloadError } = await bucket.download(`${id}/${name}`);
    if (downloadError) throw downloadError;
    return data;
  }));
}

type CloudReview = {
  booking_id: string;
  rating: number;
  comment: string;
  created_at: string;
};

export async function readCloudBookingReviews(customerId: string): Promise<LocalBookingReview[]> {
  const { data, error } = await requireCloudClient().from('booking_reviews')
    .select('booking_id,rating,comment,created_at')
    .returns<CloudReview[]>();
  if (error) throw error;
  return data.map((review) => ({
    bookingId: review.booking_id,
    customerId,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.created_at.slice(0, 10),
  }));
}

export async function saveCloudBookingReview(review: LocalBookingReview): Promise<LocalBookingReview> {
  const { data, error } = await requireCloudClient().rpc('save_booking_review', {
    review_booking_id: review.bookingId,
    review_rating: review.rating,
    review_comment: review.comment,
  }).single<CloudReview>();
  if (error) throw error;
  return { ...review, createdAt: data.created_at.slice(0, 10) };
}

export async function readCloudWorkerRating() {
  const { data, error } = await requireCloudClient().rpc('get_my_worker_rating')
    .single<{ average_rating: number | null; review_count: number }>();
  if (error) throw error;
  return { average: data.average_rating, count: data.review_count };
}
