import { NextResponse } from 'next/server';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';

// Fallback photo upload, used when the browser can't shrink a photo itself
// (some iPhone/Mac HEIC photos, very large files, older Safari). The browser
// then sends the original straight to Vercel Blob; this route only issues the
// short-lived upload permission. Behind the Basic Auth gate in middleware.ts.
// The publish step (scripts/publish-from-register.py) resizes the original.
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as HandleUploadBody | null;
  if (!body) return NextResponse.json({ error: 'bad-request' }, { status: 400 });
  try {
    const json = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async pathname => {
        if (!/^artworks\/[A-Za-z0-9-]+\/[^/]+$/.test(pathname)) throw new Error('bad path');
        return {
          // Unlabelled files arrive as octet-stream; the publish step checks it's a photo.
          allowedContentTypes: ['image/*', 'application/octet-stream'],
          maximumSizeInBytes: 60 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(json);
  } catch (err) {
    console.error('[api/admin/artworks/upload-token]', err);
    return NextResponse.json({ error: String((err as Error).message || err) }, { status: 400 });
  }
}
