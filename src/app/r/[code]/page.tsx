import type { Metadata } from 'next';
import { recordHit } from '@/lib/tracking';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Ritushka — Introduction',
  robots: { index: false, follow: false },
};

const PDF = '/ritushka-introduction.pdf';

// Personal link from an outreach email: report the open, then show the PDF.
export default async function TrackedIntro({ params }: { params: { code: string } }) {
  const code = String(params.code || '').toLowerCase();
  await recordHit(code).catch(() => {});
  const script = `(function(){var b=JSON.stringify({code:${JSON.stringify(code)}});
try{navigator.sendBeacon('/api/track',new Blob([b],{type:'text/plain'}))}catch(e){}
setTimeout(function(){location.replace(${JSON.stringify(PDF)})},150)})();`;
  return (
    <div className="mx-auto max-w-content px-5 py-24 text-center sm:px-8">
      <p className="font-serif text-2xl text-ink">Opening the introduction…</p>
      <p className="mt-4 text-sm text-ink/65">
        If it doesn’t open, <a className="underline" href={PDF}>view the PDF here</a>.
      </p>
      <script dangerouslySetInnerHTML={{ __html: script }} />
    </div>
  );
}
