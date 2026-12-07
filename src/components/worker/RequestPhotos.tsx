'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useT } from '@/contexts/LanguageProvider';
import { downloadCloudBookingPhotos } from '@/lib/cloudBookings';
import { supabaseAuthEnabled } from '@/lib/supabaseBrowser';
import { readLocalServiceRequests } from '@/lib/serviceRequestData';

export function RequestPhotos({ requestId }: { requestId: string }) {
  const { language } = useT();
  const preview = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<{ photo: string; label: string } | null>(null);
  const [loaded, setLoaded] = useState<{ requestId: string; photos: string[] }>();
  const photos = loaded?.requestId === requestId ? loaded.photos : [];

  useEffect(() => {
    let active = true;
    const urls: string[] = [];

    const requestPhotos = supabaseAuthEnabled
      ? downloadCloudBookingPhotos(requestId)
      : Promise.resolve().then(() => {
        const saved = readLocalServiceRequests().find(request => request.id === requestId)?.photos;
        return Array.isArray(saved)
          ? saved.filter(photo => typeof photo === 'string' && photo.startsWith('data:image/jpeg;base64,'))
          : [];
      });

    void requestPhotos.then(images => {
      if (!active) return;
      const photos = images.map(image => {
        if (typeof image === 'string') return image;
        const url = URL.createObjectURL(image);
        urls.push(url);
        return url;
      });
      setLoaded({ requestId, photos });
    }).catch(() => { if (active) setLoaded({ requestId, photos: [] }); });

    return () => {
      active = false;
      urls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [requestId]);

  if (!photos.length) return null;
  const ur = language === 'ur';

  return <div className="mt-3">
    <p className="mb-2 text-xs font-semibold text-white/70">{ur ? 'صارف کی تصاویر' : 'Customer photos'}</p>
    <ul className="flex flex-wrap gap-2">
      {photos.map((photo, index) => {
        const label = ur ? `صارف کی تصویر ${index + 1}` : `Customer photo ${index + 1}`;
        return <li key={photo}>
          <button type="button" aria-label={ur ? `${label} کھولیں` : `Open ${label.toLowerCase()}`}
            className="block cursor-zoom-in rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
            onClick={() => {
              setSelected({ photo, label });
              preview.current?.showModal();
            }}>
            <Image src={photo} unoptimized alt={label} width={160} height={120}
              className="h-24 w-32 rounded-lg border border-white/10 bg-white/5 object-contain hover:border-cyan" />
          </button>
        </li>;
      })}
    </ul>
    <dialog ref={preview} onClose={() => setSelected(null)}
      aria-label={selected?.label ?? (ur ? 'تصویر' : 'Photo preview')}
      className="m-auto max-h-[90dvh] w-[min(92vw,60rem)] max-w-none overflow-auto rounded-2xl border border-white/15 bg-[#101426] p-4 text-white backdrop:bg-black/75">
      {selected && <>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">{selected.label}</h3>
          <button type="button" autoFocus onClick={() => preview.current?.close()}
            aria-label={ur ? 'بند کریں' : 'Close photo'}
            className="grid size-10 place-items-center rounded-xl bg-white/10 text-xl hover:bg-white/20">×</button>
        </div>
        <Image src={selected.photo} unoptimized alt={selected.label} width={1280} height={960}
          className="mx-auto max-h-[72dvh] w-full object-contain" />
      </>}
    </dialog>
  </div>;
}
