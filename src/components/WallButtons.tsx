'use client';
// "See it on your wall" (upload a photo of your wall) for everyone, plus "Live on your wall" on phones and
// tablets: the camera view from the Fifty Pages of Shades site (components/LiveWall.tsx), which shows the
// painting at true size in the oak shadow frame on the wall in front of the visitor.
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { liveSupported, startLive, type LiveStart } from '@/lib/liveStart';
import type { LiveWork } from '@/components/LiveWall';

const LiveWall = dynamic(() => import('@/components/LiveWall'), { ssr: false });

export default function WallButtons({ slug, works }: { slug: string; works: LiveWork[] }) {
  const [canLive, setCanLive] = useState(false);
  const [live, setLive] = useState<LiveStart | null>(null);
  useEffect(() => {
    if (!liveSupported() || !works.some(w => w.slug === slug)) return;
    setCanLive(true);
    import('@/components/LiveWall'); // load it now, so it opens instantly
  }, [slug, works]);

  const photo = `/view-on-your-wall?work=${slug}`;
  const pill = 'inline-flex items-center justify-center rounded-full border px-6 py-2.5 text-sm transition';
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {canLive && (
        // startLive() must run inside the tap itself: phones only allow the camera and motion sensors then.
        <button type="button" onClick={() => setLive(startLive())}
          className={`${pill} border-ink bg-ink text-bone hover:bg-transparent hover:text-ink`}>
          <svg aria-hidden className="mr-2 flex-none" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          Live on your wall
        </button>
      )}
      <Link href={photo} className={`${pill} border-ink text-ink hover:bg-ink hover:text-bone`}>
        {canLive ? 'Use a photo' : 'See it on your wall'}
      </Link>
      {live && <LiveWall start={live} works={works} startSlug={slug} startSize="" onClose={() => setLive(null)} />}
    </div>
  );
}
