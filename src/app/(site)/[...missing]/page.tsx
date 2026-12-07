import { notFound } from 'next/navigation';

/**
 * Catch-all for URLs that match no other route.
 *
 * Next.js only renders a route group's not-found.tsx when notFound() is
 * called from inside that group; an unmatched URL otherwise falls through to
 * the framework's bare default 404 (no header, footer or links). Every real
 * route is static or more specific, so this only ever sees missing pages, and
 * hands them to (site)/not-found.tsx, inside the site layout, with status 404.
 */
export default function Missing() {
  notFound();
}
