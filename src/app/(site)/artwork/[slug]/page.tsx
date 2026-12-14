import { notFound } from 'next/navigation';
import Link from 'next/link';
import Container from '@/components/Container';
import Breadcrumbs from '@/components/Breadcrumbs';
import PlaceholderImage from '@/components/PlaceholderImage';
import EnquiryForm from '@/components/EnquiryForm';
import Gallery from '@/components/Gallery';
import JsonLd from '@/components/JsonLd';
import WallButtons from '@/components/WallButtons';
import type { LiveWork } from '@/components/LiveWall';
import imageVersions from '@/data/image-versions.json';
import { artworks, getArtwork, relatedArtworks, mockupsForArtwork, collectionName, priceLabel, soldPriceLabel, dims, aspect, framing } from '@/lib/data';
import { isInPrintProgramme } from '@/lib/prints';
import { buildMetadata } from '@/lib/seo';
import { graph, visualArtworkSchema, breadcrumbSchema } from '@/lib/schema';
import { applyLive } from '@/lib/live';

// Pre-built WebP copies (scripts/build-image-variants.mjs), as lib/image-loader.ts serves them.
const variant = (src: string, w: number) => {
  const v = (imageVersions as Record<string, string>)[src];
  return `/_img${src.replace(/\.(jpe?g|png|webp)$/i, '')}-${w}.webp${v ? `?v=${v}` : ''}`;
};

/** Works the live camera view can hang (swipe between them): those for sale with a recorded size. */
function liveWorks(): LiveWork[] {
  return artworks
    .filter(w => w.status !== 'sold' && w.widthCm != null && w.heightCm != null && w.imageWidth > 0)
    .map(w => ({
      slug: w.slug, title: w.title, image: variant(w.image, 1920), thumb: variant(w.image, 128),
      pixels: { w: w.imageWidth, h: w.imageHeight }, size: `${w.widthCm} x ${w.heightCm} cm`,
    }));
}

export function generateStaticParams() { return artworks.map(a => ({ slug: a.slug })); }
export async function generateMetadata({ params }: { params: { slug: string } }) {
  await applyLive();
  const a = getArtwork(params.slug); if (!a) return {};
  return buildMetadata({ title: a.seoTitle, description: a.metaDescription, path: `/artwork/${a.slug}`, image: a.image, imageAlt: a.alt });
}

export default async function ArtworkPage({ params }: { params: { slug: string } }) {
  await applyLive();
  const a = getArtwork(params.slug); if (!a) notFound();
  const related = relatedArtworks(a);
  const mocks = mockupsForArtwork(a.slug);
  // The register description is Ritushka's own words. The generated `story` is kept
  // for structured data only — its second paragraph repeats size, frame and price,
  // all of which the Specification list below already states.
  const description = a.registerDescription ?? a.story.split('\n\n')[0];
  const soldFor = soldPriceLabel(a);
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Portfolio', path: '/portfolio' },
    { name: collectionName(a.primaryCollection), path: `/collections/${a.primaryCollection}` },
    { name: a.title, path: `/artwork/${a.slug}` },
  ];
  return (
    <Container className="py-14">
      <JsonLd data={graph(visualArtworkSchema(a), breadcrumbSchema(crumbs))} />
      <Breadcrumbs crumbs={crumbs} />
      <div className="mt-6 grid gap-12 lg:grid-cols-2">
        <div>
          <PlaceholderImage src={a.image} alt={a.alt} ratio={aspect(a)} priority framed bright />
          {mocks.length > 0 && (
            <div className="mt-6 grid grid-cols-3 gap-3">
              {mocks.map(m => (
                <Link key={m.slug} href={`/mockups/${m.slug}`}>
                  <PlaceholderImage src={m.image} alt={m.alt} ratio={m.aspect} />
                </Link>
              ))}
            </div>
          )}
        </div>
        <div>
          <p className="text-xs uppercase tracking-widest text-ink/65">{collectionName(a.primaryCollection)}</p>
          <h1 className="mt-2 font-serif text-4xl text-ink md:text-5xl">{a.title}</h1>
          {/* A sold work leads with the fact of the sale and the price it
              achieved — the archive is a record of the market, not a price
              list. Works sold before the register recorded a figure simply
              read "Sold". */}
          <p className="mt-3 text-xl text-ink/70">
            {a.status === 'sold' ? (
              <>
                <span className="text-ink">Sold</span>
                {soldFor && <span className="text-ink/55">{' · achieved '}{soldFor}</span>}
              </>
            ) : priceLabel(a) === 'Enquire' ? 'Price on application' : priceLabel(a)}
          </p>
          <div className="prose-art mt-6">
            <p>{description}</p>
          </div>
          {a.inspiration && (
            <figure className="mt-6 border-l border-sand pl-5">
              <figcaption className="text-xs uppercase tracking-widest text-ink/65">Artist&rsquo;s inspiration</figcaption>
              <blockquote className="mt-2 font-serif text-lg italic leading-relaxed text-ink/80">{a.inspiration}</blockquote>
            </figure>
          )}

          <section className="mt-8 border-t border-sand pt-6" aria-labelledby="specification">
            <h2 id="specification" className="font-serif text-xl text-ink">Specification</h2>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-8 gap-y-3 text-sm">
              <dt className="text-ink/65">Dimensions</dt>
              <dd>{dims(a)}</dd>
              {a.depthCm != null && (<>
                <dt className="text-ink/65">Depth</dt>
                <dd>{a.depthCm} cm{a.depthIn != null && ` (${a.depthIn} in)`}</dd>
              </>)}
              <dt className="text-ink/65">Orientation</dt>
              <dd className="capitalize">{a.orientation}</dd>
              <dt className="text-ink/65">Medium</dt>
              <dd>{a.medium || 'Original painting — details on request'}</dd>
              <dt className="text-ink/65">Framing</dt>
              <dd>{framing(a)} — <Link href="/framing" className="underline hover:text-ink">custom framing available</Link></dd>
              <dt className="text-ink/65">Edition</dt>
              <dd>{a.edition}{a.edition === 'Original' && ' — a unique, one-off work'}</dd>
              {a.year != null && (<>
                <dt className="text-ink/65">Year</dt>
                <dd>{a.year}</dd>
              </>)}
              <dt className="text-ink/65">Palette</dt>
              <dd className="capitalize">{a.palette}</dd>
              <dt className="text-ink/65">Availability</dt>
              <dd>{a.status === 'sold' ? 'Sold — commission a related work'
                : a.status === 'reserved' ? 'Reserved — enquire to hear if it becomes available'
                : 'Available — enquire to confirm'}</dd>
              {soldFor && (<>
                <dt className="text-ink/65">Sale price</dt>
                <dd>{soldFor}</dd>
              </>)}
              <dt className="text-ink/65">Shipping</dt>
              <dd>Worldwide, insured, with certificate of authenticity</dd>
              {a.inventoryId && (<>
                <dt className="text-ink/65">Reference</dt>
                <dd>{a.inventoryId}</dd>
              </>)}
            </dl>
          </section>
          <div className="mt-8 rounded-lg border border-sand p-6">
            <h2 className="font-serif text-2xl text-ink">{a.status === 'sold' ? 'Commission a related work' : 'Enquire about this work'}</h2>
            <p className="mt-2 text-sm text-ink/65">Ask about size, medium, price and availability — Ritushka&rsquo;s studio replies within two business days.</p>
            <div className="mt-4"><EnquiryForm subject={a.title} kind={a.status === 'sold' ? 'commission' : 'enquiry'} /></div>
          </div>
          {a.status !== 'sold' && a.widthCm != null && a.heightCm != null && (
            <WallButtons slug={a.slug} works={liveWorks()} />
          )}
          {isInPrintProgramme(a.slug) && (
            <p className="mt-4 text-sm">
              Also available as a <Link href={`/limited-edition-prints/${a.slug}`} className="underline">limited edition print</Link>.
            </p>
          )}
          <p className="mt-4 text-sm">
            See Ritushka&rsquo;s paintings in person at{' '}
            <a href="https://www.nitagallery.com.au/ritushka" className="underline">NITA Gallery in Surry Hills</a>
            {a.status !== 'sold' && (<>, or buy originals and prints from the{' '}
            <a href="https://www.nitagallery.com.au/shop" className="underline">NITA Gallery shop</a></>)}.
          </p>
          <p className="mt-4 text-sm">Part of:{' '}
            {a.collections.map((c, i) => (
              <span key={c}>{i > 0 && ', '}<Link href={`/collections/${c}`} className="underline">{collectionName(c)}</Link></span>
            ))}
          </p>
        </div>
      </div>
      {related.length > 0 && (
        <section className="mt-20 border-t border-sand pt-10">
          <h2 className="font-serif text-3xl text-ink">Related works</h2>
          <div className="mt-8"><Gallery items={related} /></div>
        </section>
      )}
    </Container>
  );
}
