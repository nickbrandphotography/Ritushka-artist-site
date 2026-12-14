import { readFileSync } from 'node:fs';

// Mockup URLs move when an artwork is matched to a different interior scene.
// scripts/match-scenes.py records every change here so no link ever 404s.
const mockupRedirects = JSON.parse(readFileSync('./mockups/redirects.json', 'utf8'));

// Blog posts retired in the templated-content cleanup (scripts/rewrite-blog-content.py)
// — each 301s to the closest surviving post or collection so no former URL 404s.
const blogRedirects = JSON.parse(readFileSync('./scripts/.blog-redirects.json', 'utf8'));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    // Vercel's Image Optimization is not used: the free plan's 5,000 monthly
    // transformations ran out (Dec 2026) and further images then fail to load.
    // scripts/build-image-variants.mjs makes the resized WebP copies before
    // every dev/build run, and this loader points next/image at them.
    // The widths here must match WIDTHS in the script and the loader.
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    deviceSizes: [640, 1080, 1920],
    imageSizes: [128, 384],
  },
  // Titles corrected against the Artwork Register — keep the old URLs alive.
  async redirects() {
    const slugs = {
      erruption: 'eruption',
      mashmellow: 'marshmallow',
      'piece-of-white-heavan': 'peace-of-white-heaven',
      'tree-of-our-life': 'tree-of-our-lives',
    };
    const rooms = {
      erruption: 'penthouse',
      mashmellow: 'modern-apartment',
      'piece-of-white-heavan': 'hotel-lobby',
      'tree-of-our-life': 'modern-apartment',
    };
    return [
      ...Object.entries(slugs).map(([from, to]) => ({
        source: `/artwork/${from}`,
        destination: `/artwork/${to}`,
        permanent: true,
      })),
      ...Object.entries(slugs).map(([from, to]) => ({
        source: `/mockups/${from}-in-${rooms[from]}`,
        destination: `/mockups/${to}-in-${rooms[from]}`,
        permanent: true,
      })),
      // "Wave" was a stray duplicate entry, never part of the Artwork
      // Register — removed from artworks.ts/mockups.ts. Redirected rather
      // than left to 404, in case either URL was ever crawled or bookmarked.
      { source: '/artwork/wave', destination: '/collections/abstract-seascapes', permanent: true },
      { source: '/mockups/wave-in-boardroom', destination: '/mockups', permanent: true },
      ...Object.entries(mockupRedirects).map(([from, to]) => ({
        source: `/mockups/${from}`,
        destination: `/mockups/${to}`,
        permanent: true,
      })),
      ...Object.entries(blogRedirects).map(([from, to]) => ({
        source: `/blog/${from}`,
        destination: to,
        permanent: true,
      })),
    ];
  },

  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          // "Live on your wall" uses the camera and motion sensors on this site only.
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), gyroscope=(self), accelerometer=(self)' },
        ],
      },
      {
        // Image files served straight from /public (hero banner, og/, about/
        // photos …). Vercel sends these with max-age=0 by default, so returning
        // visitors re-download them. Their filenames don't change when an image
        // is replaced, so cache for a week rather than "forever"; browsers then
        // revalidate in the background for a further day. /_next/ is excluded:
        // Next already marks its own static files and optimised images, and
        // the app/icon.png + app/apple-icon.png routes, which it caches itself.
        source: '/:path((?!_next/|icon\\.png|apple-icon\\.png).*\\.(?:jpg|jpeg|png|webp|avif|gif|svg|ico))',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' },
        ],
      },
    ];
  },
};
export default nextConfig;
