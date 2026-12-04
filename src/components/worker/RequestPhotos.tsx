'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useT } from '@/contexts/LanguageProvider';
import { downloadCloudBookingPhotos } from '@/lib/cloudBookings';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';
import { readLocalServiceRequests } from '@/lib/serviceRequestData';

export function RequestPhotos({ requestId }: { requestId: string }) {
  const { language } = useT();
  const [photos, setPhotos] = useState<string[]>([]);

  useEffect(() => {
    if (supabaseAuthEnabled) {
      let active = true;
      let urls: string[] = [];
      setPhotos([]);
      void downloadCloudBookingPhotos(requestId).then((images) => {
        if (!active) return;
        urls = images.map((image) => URL.createObjectURL(image));
        setPhotos(urls);
      }).catch(() => { if (active) setPhotos([]); });
      return () => {
        active = false;
        urls.forEach((url) => URL.revokeObjectURL(url));
      };
    }
    const saved = readLocalServiceRequests().find((request) => request.id === requestId)?.photos;
    setPhotos(Array.isArray(saved)
      ? saved.filter((photo) => typeof photo === 'string' && photo.startsWith('data:image/jpeg;base64,'))
      : []);
  }, [requestId]);

  if (!photos.length) return null;
  const ur = language === 'ur';

  return <div className="mt-3">
    <p className="mb-2 text-xs font-semibold text-white/70">{ur ? 'صارف کی تصاویر' : 'Customer photos'}</p>
    <ul className="flex flex-wrap gap-2">
      {photos.map((photo, index) => <li key={index}>
        <Image
          src={photo}
          unoptimized
          alt={ur ? `صارف کی تصویر ${index + 1}` : `Customer photo ${index + 1}`}
          width={160}
          height={120}
          className="h-24 w-32 rounded-lg border border-white/10 bg-white/5 object-contain"
        />
      </li>)}
    </ul>
  </div>;
}
