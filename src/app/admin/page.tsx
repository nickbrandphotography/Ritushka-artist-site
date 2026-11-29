import type { Metadata } from 'next';
import { listEnquiries, storeEnabled } from '@/lib/store';
import { mailEnabled } from '@/lib/mailer';
import AdminBoard from '@/components/AdminBoard';
import { listLinkStats } from '@/lib/tracking';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Studio Admin', robots: { index: false, follow: false } };

export default async function AdminPage() {
  // A deleted or unreachable database must not take the whole page down.
  let storeError = '';
  const enquiries = storeEnabled
    ? await listEnquiries().catch(err => { storeError = String(err?.cause?.code || err?.message || err); return []; })
    : [];
  const opens = storeEnabled ? await listLinkStats().catch(() => []) : [];
  const fmt = (t: number) => t ? new Date(t).toLocaleString('en-AU', { timeZone: 'Australia/Sydney', dateStyle: 'medium', timeStyle: 'short' }) : '—';
  return (
    <div className="mx-auto max-w-content px-5 py-10 sm:px-8">
      <header className="flex flex-wrap items-baseline justify-between gap-3 border-b border-sand pb-5">
        <h1 className="font-serif text-3xl text-ink">Studio enquiries</h1>
        <nav className="flex gap-4 text-sm text-ink/65">
          <a href="/admin/artworks" className="underline">Artwork Register</a>
          <span>{enquiries.length} total</span>
        </nav>
      </header>
      {storeError && (
        <p className="mt-6 rounded-md bg-red-50 p-4 text-sm text-red-900">
          <strong>The database can’t be reached</strong> ({storeError}), so enquiries and outreach PDF
          opens aren’t being saved. Enquiries still reach your inbox by email. Create a new Upstash Redis
          database, update <code>UPSTASH_REDIS_REST_URL</code> and <code>UPSTASH_REDIS_REST_TOKEN</code> in
          Vercel, then redeploy.
        </p>
      )}
      {!storeEnabled && !mailEnabled && (
        <p className="mt-6 rounded-md bg-red-50 p-4 text-sm text-red-900">
          <strong>Enquiries are being lost.</strong> Neither storage nor email is configured, so the
          form now returns an error and asks visitors to email the studio directly. Add the variables
          below in Vercel → Settings → Environment Variables, then redeploy. See <code>docs/CONTACT-APP.md</code>.
        </p>
      )}
      {!storeEnabled && mailEnabled && (
        <p className="mt-6 rounded-md bg-amber-50 p-4 text-sm text-amber-900">
          Storage isn’t configured, so nothing is listed here — but enquiries <em>are</em> reaching your
          inbox. Add <code>UPSTASH_REDIS_REST_URL</code> and <code>UPSTASH_REDIS_REST_TOKEN</code> in
          Vercel → Settings → Environment Variables, then redeploy.
        </p>
      )}
      {storeEnabled && !mailEnabled && (
        <p className="mt-6 rounded-md bg-amber-50 p-4 text-sm text-amber-900">
          Email notifications are off — enquiries are saved here, but nothing is sent to your inbox, so
          you must check this page manually. Add <code>RESEND_API_KEY</code> in Vercel → Settings →
          Environment Variables, then redeploy.
        </p>
      )}
      <AdminBoard initial={enquiries} />
      <section className="mt-12">
        <h2 className="font-serif text-2xl text-ink">Outreach PDF opens</h2>
        <p className="mt-1 text-sm text-ink/65">
          Opens are counted only from a real browser. “Link checks” include automatic scans by the
          recipient’s email security, so a check without an open usually means nobody has looked yet.
        </p>
        {opens.length === 0 ? (
          <p className="mt-4 text-sm text-ink/65">No tracked links opened yet.</p>
        ) : (
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-ink/65"><tr><th className="py-2 pr-4">Recipient</th><th className="pr-4">Opens</th><th className="pr-4">First opened</th><th className="pr-4">Last opened</th><th>Link checks</th></tr></thead>
            <tbody>
              {opens.map(o => (
                <tr key={o.code} className="border-t border-sand">
                  <td className="py-2 pr-4">{o.label}</td><td className="pr-4">{o.opens}</td>
                  <td className="pr-4">{fmt(o.firstOpen)}</td><td className="pr-4">{fmt(o.lastOpen)}</td><td>{o.hits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
