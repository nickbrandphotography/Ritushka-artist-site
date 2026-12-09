import type { Metadata } from 'next';
import Link from 'next/link';
import { listArtworks, registerStoreEnabled } from '@/lib/register-store';
import { artworks } from '@/lib/data';
import ArtworkRegister from '@/components/ArtworkRegister';
import published from '@/data/register-published.json';
import type { PublishedState } from '@/lib/publish-state';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Artwork Register', robots: { index: false, follow: false } };

export default async function ArtworkRegisterPage() {
  let error = '';
  const records = registerStoreEnabled
    ? await listArtworks().catch(err => { error = `The database can't be reached (${String(err?.cause?.code || err?.message || err)}).`; return []; })
    : [];
  if (!registerStoreEnabled) error = 'Storage isn’t configured, so the register can’t be saved.';
  // Photos already on the website, by inventory ID, used as list thumbnails.
  const thumbs: Record<string, string> = {};
  for (const a of artworks) if (a.inventoryId) thumbs[a.inventoryId] = a.image;

  return (
    <div className="mx-auto max-w-content px-5 py-10 sm:px-8">
      <header className="flex flex-wrap items-baseline justify-between gap-3 border-b border-sand pb-5">
        <h1 className="font-serif text-3xl text-ink">Artwork Register</h1>
        <nav className="flex gap-4 text-sm text-ink/70">
          <Link href="/admin" className="underline">Enquiries &amp; PDF opens</Link>
          <span>{records.length} artworks</span>
        </nav>
      </header>
      <ArtworkRegister initial={records} thumbs={thumbs} error={error} published={published as PublishedState} />
    </div>
  );
}
