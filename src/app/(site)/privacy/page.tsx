import Prose from '@/components/Prose';
import { site } from '@/site.config';
import { buildMetadata } from '@/lib/seo';
export const metadata = buildMetadata({
  title: 'Privacy Policy',
  description: `How ${site.brand.name} collects, stores and uses personal information submitted through enquiry, commission, trade and newsletter forms.`,
  path: '/privacy',
  noindex: true,
});
const updated = new Date().toLocaleDateString('en-AU', { year: 'numeric', month: 'long' });
export default function Page() {
  return (
    <Prose title="Privacy policy" intro={`Last updated ${updated}.`} crumbs={[{ name: 'Home', path: '/' }, { name: 'Privacy', path: '/privacy' }]}>
      <p>
        This policy explains what personal information {site.brand.name} collects through {site.url.replace('https://', '')},
        why, and what happens to it. It applies to the enquiry, commission, trade and newsletter forms on this site.
      </p>

      <h2>Information we collect</h2>
      <p>Only what you submit directly through a form: your name, email address, and — depending on the form — phone
        number, company or studio name, the message you write, and for commission enquiries, a desired size and
        palette. Newsletter sign-up collects only an email address.</p>

      <h2>Analytics and cookies</h2>
      <p>This site uses Google Analytics to understand how visitors find and use it — for example, which pages are
        viewed, how long for, roughly where visitors are located (city or country), what device and browser they use,
        and which website or search brought them here. Google Analytics sets cookies in your browser to do this. It uses
        your IP address only to estimate location and does not store it; it does not tell us who you are, and we never combine it with
        information you submit through a form. The data is processed by Google on our behalf; see{' '}
        <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">how Google uses
        information from sites that use its services</a>. You can block these cookies in your browser settings or opt out
        of Google Analytics entirely with Google&rsquo;s{' '}
        <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer">opt-out browser add-on</a>.
        This site uses no advertising trackers.</p>

      <h2>How we use it</h2>
      <p>To respond to your enquiry, progress a commission or trade application, and — only if you&rsquo;ve ticked the
        collector-list checkbox on a form, or signed up separately — to send occasional updates about new work and
        private viewings. We do not use your information for any other purpose, and we do not sell, rent or trade
        personal information to third parties.</p>

      <h2>Where it&rsquo;s stored</h2>
      <p>Form submissions are stored in a private database (Upstash, a Redis hosting provider) and enquiry
        notifications are sent by email via Resend, a transactional email provider. Both are processors acting on the
        studio&rsquo;s behalf — they do not use your information for their own purposes. Only the studio can access stored
        enquiries, through a password-protected admin dashboard.</p>

      <h2>How long we keep it</h2>
      <p>Enquiry and commission records are kept for as long as reasonably needed to manage the relationship — including
        after a sale, for authenticity, warranty and resale-provenance purposes — and can be deleted on request at any
        time (see below). Newsletter addresses are kept until you unsubscribe or ask to be removed.</p>

      <h2>Your rights</h2>
      <p>You can ask what information we hold about you, ask us to correct it, ask us to delete it, or withdraw
        consent to marketing emails at any time, by emailing <a href={`mailto:${site.contact.email}`}>{site.contact.email}</a>.
        We&rsquo;ll respond within a reasonable time and confirm once it&rsquo;s actioned.</p>

      <h2>Contact</h2>
      <p>For any privacy question or request, email <a href={`mailto:${site.contact.email}`}>{site.contact.email}</a>.</p>
    </Prose>
  );
}
