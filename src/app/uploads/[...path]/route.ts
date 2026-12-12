// GET /uploads/<path> — serves admin-uploaded character media from the R2 bucket.
// (On a Node server these files lived in public/uploads; on Cloudflare Workers they live in R2.)
import { readUpload } from '@/services/storage';

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  let obj: R2ObjectBody | null;
  try {
    obj = await readUpload(path.join('/'));
  } catch {
    return new Response('Not found', { status: 404 });
  }
  if (!obj) return new Response('Not found', { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('Cache-Control', 'public, max-age=86400');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(obj.body, { headers });
}
