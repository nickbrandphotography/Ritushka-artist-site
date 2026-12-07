import Script from 'next/script';

/**
 * Google Analytics 4 (property "Ritushka", stream www.ritushka.com).
 *
 * Mounted in the (site) layout only, so the password-protected /admin pages
 * and the /r/ QR redirects are never counted as visits. Loaded with
 * afterInteractive so it never delays the page itself. GA4 records page
 * views on client-side navigation by itself (Enhanced measurement →
 * "Page changes based on browser history events"), so no router hook is
 * needed here. Disclosed in the privacy policy (/privacy).
 */
const GA_ID = 'G-1VLZSPYE7C';

export default function GoogleAnalytics() {
  // Only the live site reports: local builds and Vercel previews stay out of
  // the figures.
  if (process.env.VERCEL_ENV !== 'production') return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
      <Script id="ga4" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}');`}
      </Script>
    </>
  );
}
