// =============================================================
// Storage Service — Local file storage & S3-compatible stubs
// =============================================================

import path from 'node:path';
import { uploadsBucket } from '@/lib/cf-env';

export interface StorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

// On Cloudflare Workers uploads live in the R2 bucket bound as UPLOADS, under the key prefix "uploads/".
// They are served by the route src/app/uploads/[...path]/route.ts at the same /uploads/<path> URLs as before.
const UPLOADS_ROOT = '/uploads';
const R2_PREFIX = 'uploads/';

function getStorageConfig(): StorageConfig | null {
  const endpoint = process.env.S3_ENDPOINT;
  const region = process.env.S3_REGION;
  const bucket = process.env.S3_BUCKET_NAME;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;

  if (!endpoint || !region || !bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return { endpoint, region, bucket, accessKeyId, secretAccessKey };
}

/**
 * Check if S3 storage is configured.
 */
export function isStorageConfigured(): boolean {
  return getStorageConfig() !== null;
}

/**
 * Check if local file storage is the active mode (S3 not configured).
 */
export function isLocal(): boolean {
  return !isStorageConfigured();
}

// Media upload validation constants
export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];
export const ALLOWED_VIDEO_TYPES = [
  'video/mp4',
  'video/webm',
];
export const ALLOWED_AUDIO_TYPES = [
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/webm',
];

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export type MediaType = 'image' | 'video' | 'audio';

/**
 * Determine the media type from a MIME type, or null if unsupported.
 */
export function getMediaTypeFromMime(mimeType: string): MediaType | null {
  if (ALLOWED_IMAGE_TYPES.includes(mimeType)) return 'image';
  if (ALLOWED_VIDEO_TYPES.includes(mimeType)) return 'video';
  if (ALLOWED_AUDIO_TYPES.includes(mimeType)) return 'audio';
  return null;
}

/**
 * Sanitize a filename: lowercase, strip special characters, and prepend a timestamp.
 */
export function sanitizeFilename(filename: string): string {
  const rawExt = path.extname(filename).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const rawBase = path.basename(filename, path.extname(filename));
  const cleanBase =
    rawBase
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'file';

  return `${Date.now()}-${cleanBase}${rawExt}`;
}

/**
 * Validate an upload file's type and size.
 */
export function validateUpload(
  mimeType: string,
  sizeBytes: number,
  mediaType: MediaType
): { valid: boolean; error?: string } {
  const allowedByType: Record<MediaType, string[]> = {
    image: ALLOWED_IMAGE_TYPES,
    video: ALLOWED_VIDEO_TYPES,
    audio: ALLOWED_AUDIO_TYPES,
  };

  const maxByType: Record<MediaType, number> = {
    image: MAX_IMAGE_SIZE_BYTES,
    video: MAX_VIDEO_SIZE_BYTES,
    audio: MAX_AUDIO_SIZE_BYTES,
  };

  const allowedTypes = allowedByType[mediaType];
  const maxSize = maxByType[mediaType];

  if (!allowedTypes.includes(mimeType)) {
    return {
      valid: false,
      error: `Invalid file type: ${mimeType}. Allowed: ${allowedTypes.join(', ')}`,
    };
  }

  if (sizeBytes > maxSize) {
    return {
      valid: false,
      error: `File too large: ${(sizeBytes / 1024 / 1024).toFixed(1)} MB. Max: ${maxSize / 1024 / 1024} MB`,
    };
  }

  return { valid: true };
}

/**
 * Resolve a relative path safely within the uploads area (no traversal out of it).
 */
export function resolveSafeUploadPath(relativePath: string): {
  cleanRelative: string;
  key: string;
} {
  const cleanRelative = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const full = path.posix.resolve(UPLOADS_ROOT, cleanRelative);

  if (full !== UPLOADS_ROOT && !full.startsWith(UPLOADS_ROOT + '/')) {
    throw new Error('Invalid upload path: path traversal is not allowed.');
  }

  const normalized = full.slice(UPLOADS_ROOT.length + 1);
  return { cleanRelative: normalized, key: R2_PREFIX + normalized };
}

/**
 * Save a file to the R2 uploads bucket under uploads/<relativePath>.
 * Returns the public URL path /uploads/<relativePath>.
 */
export async function uploadFileLocal(
  buffer: Uint8Array,
  relativePath: string,
  contentType?: string
): Promise<string> {
  const { cleanRelative, key } = resolveSafeUploadPath(relativePath);
  await uploadsBucket().put(key, buffer, {
    httpMetadata: contentType ? { contentType } : undefined,
  });
  return `/uploads/${cleanRelative}`;
}

/**
 * Delete a file from the R2 uploads bucket. Missing files are ignored.
 */
export async function deleteFileLocal(relativePath: string): Promise<void> {
  const { key } = resolveSafeUploadPath(relativePath);
  await uploadsBucket().delete(key);
}

/**
 * List files directly inside uploads/<directory>.
 * Returns file names relative to the directory.
 */
export async function listLocalFiles(directory: string): Promise<string[]> {
  const { key } = resolveSafeUploadPath(directory);
  const prefix = key.endsWith('/') ? key : key + '/';
  const names: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await uploadsBucket().list({ prefix, delimiter: '/', cursor });
    for (const obj of page.objects) names.push(obj.key.slice(prefix.length));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return names;
}

/**
 * Read an uploaded file from R2 (used by the /uploads/[...path] route).
 */
export async function readUpload(relativePath: string): Promise<R2ObjectBody | null> {
  const { key } = resolveSafeUploadPath(relativePath);
  return uploadsBucket().get(key);
}

/**
 * Upload a file to S3-compatible storage.
 * Returns the public URL of the uploaded file.
 *
 * NOTE: S3 SDK integration will be completed when storage credentials
 * are configured.
 */
export async function uploadFile(
  _file: File,
  _path: string
): Promise<{ url: string }> {
  const config = getStorageConfig();
  if (!config) {
    throw new Error(
      'Storage service not configured. Set S3_ENDPOINT, S3_REGION, S3_BUCKET_NAME, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY environment variables.'
    );
  }

  // TODO: Implement S3 upload using @aws-sdk/client-s3
  throw new Error('S3 upload implementation pending — SDK not yet installed.');
}

/**
 * Get a signed URL for a stored file.
 */
export async function getSignedUrl(_path: string): Promise<string> {
  const config = getStorageConfig();
  if (!config) {
    throw new Error('Storage service not configured.');
  }

  // TODO: Implement signed URL generation
  throw new Error('Signed URL implementation pending.');
}

/**
 * Delete a file from S3-compatible storage.
 */
export async function deleteFile(_path: string): Promise<void> {
  const config = getStorageConfig();
  if (!config) {
    throw new Error('Storage service not configured.');
  }

  // TODO: Implement S3 delete
  throw new Error('Delete implementation pending.');
}

/**
 * Generate a storage path for character media.
 */
export function characterMediaPath(
  characterSlug: string,
  filename: string
): string {
  return `characters/${characterSlug}/${filename}`;
}
