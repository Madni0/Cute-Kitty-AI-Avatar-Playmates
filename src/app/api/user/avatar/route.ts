// Profile picture — owner only. The image is served ONLY to its owner (no public URL for user photos).
//   GET    /api/user/avatar
//   POST   /api/user/avatar   multipart/form-data, field "file" (PNG/JPEG/WebP, <= 2 MB, type sniffed from bytes)
//   DELETE /api/user/avatar
import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { MAX_AVATAR_BYTES, deleteAvatar, readAvatar, saveAvatar } from '@/services/account';

export async function GET() {
  try {
    const user = await requireAuth();
    const img = await readAvatar(user.id);
    if (!img) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(img.data), {
      headers: { 'Content-Type': img.contentType, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`avatar:${user.id}`, 10, 60 * 60_000);
    const len = Number(request.headers.get('content-length') ?? 0);
    if (len > MAX_AVATAR_BYTES + 64 * 1024) throw new ApiError('INVALID_FILE', 'The image must be 2 MB or smaller.', 413);
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ApiError('INVALID_FILE', 'Send the image as multipart/form-data.', 415);
    }
    const file = form.get('file');
    if (!(file instanceof File)) throw new ApiError('INVALID_FILE', 'No file was uploaded.', 422);
    if (file.size > MAX_AVATAR_BYTES) throw new ApiError('INVALID_FILE', 'The image must be 2 MB or smaller.', 413);
    const result = await saveAvatar(user.id, new Uint8Array(await file.arrayBuffer()));
    return successResponse(result, 'Profile picture updated');
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE() {
  try {
    const user = await requireAuth();
    await deleteAvatar(user.id);
    return successResponse(undefined, 'Profile picture removed');
  } catch (err) {
    return handleApiError(err);
  }
}
