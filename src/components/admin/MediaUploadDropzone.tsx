'use client';

import {
  useCallback,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import { cn } from '@/lib/utils';

export interface MediaUploadDropzoneProps {
  characterId: string;
  characterSlug: string;
  mediaType: 'image' | 'video' | 'audio';
  onUploadComplete: () => void;
  currentMediaUrl?: string | null;
  className?: string;
}

const ACCEPT_MAP: Record<MediaUploadDropzoneProps['mediaType'], string> = {
  image: 'image/jpeg,image/png,image/webp,image/gif',
  video: 'video/mp4,video/webm',
  audio: 'audio/mpeg,audio/wav,audio/ogg,audio/webm',
};

const MAX_SIZE_MAP: Record<MediaUploadDropzoneProps['mediaType'], number> = {
  image: 10 * 1024 * 1024, // 10MB
  video: 100 * 1024 * 1024, // 100MB
  audio: 50 * 1024 * 1024, // 50MB
};

const MAX_SIZE_LABEL: Record<MediaUploadDropzoneProps['mediaType'], string> = {
  image: '10MB',
  video: '100MB',
  audio: '50MB',
};

export function MediaUploadDropzone({
  characterId,
  characterSlug,
  mediaType,
  onUploadComplete,
  currentMediaUrl,
  className,
}: MediaUploadDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const accept = ACCEPT_MAP[mediaType];
  const maxBytes = MAX_SIZE_MAP[mediaType];

  const validateFile = useCallback(
    (file: File): string | null => {
      const allowedTypes = accept.split(',');
      if (file.type && !allowedTypes.includes(file.type)) {
        return `Invalid file type (${file.type}). Allowed: ${allowedTypes.join(', ')}`;
      }
      if (file.size > maxBytes) {
        return `File exceeds maximum size of ${MAX_SIZE_LABEL[mediaType]}.`;
      }
      return null;
    },
    [accept, maxBytes, mediaType]
  );

  const uploadFile = useCallback(
    async (file: File) => {
      const validationError = validateFile(file);
      if (validationError) {
        setError(validationError);
        return;
      }

      setError(null);
      setIsUploading(true);
      setUploadProgress(0);

      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('type', mediaType);
        formData.append('slug', characterSlug);

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', `/api/admin/characters/${characterId}/media`);

          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              const percent = Math.round((event.loaded / event.total) * 100);
              setUploadProgress(percent);
            }
          };

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              setUploadProgress(100);
              resolve();
            } else {
              let message = `Upload failed (${xhr.status})`;
              try {
                const parsed = JSON.parse(xhr.responseText) as {
                  error?: string;
                  message?: string;
                };
                message = parsed.error || parsed.message || message;
              } catch {
                // Keep status-based fallback message
              }
              reject(new Error(message));
            }
          };

          xhr.onerror = () => {
            reject(new Error('Network error while uploading file.'));
          };

          xhr.send(formData);
        });

        onUploadComplete();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upload failed.');
      } finally {
        setIsUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    },
    [characterId, characterSlug, mediaType, onUploadComplete, validateFile]
  );

  const handleDelete = useCallback(async () => {
    if (!currentMediaUrl || isUploading) return;
    const confirmed = window.confirm(
      `Delete current ${mediaType} for ${characterSlug}?`
    );
    if (!confirmed) return;

    setError(null);
    setIsUploading(true);
    setUploadProgress(0);

    try {
      const response = await fetch(
        `/api/admin/characters/${characterId}/media?type=${encodeURIComponent(mediaType)}`,
        { method: 'DELETE' }
      );
      if (!response.ok) {
        let message = `Failed to delete ${mediaType} (${response.status})`;
        try {
          const parsed = (await response.json()) as {
            error?: string;
            message?: string;
          };
          message = parsed.error || parsed.message || message;
        } catch {
          // Keep status-based fallback message
        }
        throw new Error(message);
      }
      onUploadComplete();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Failed to delete ${mediaType}.`
      );
    } finally {
      setIsUploading(false);
    }
  }, [characterId, characterSlug, currentMediaUrl, isUploading, mediaType, onUploadComplete]);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);
      if (isUploading) return;

      const file = e.dataTransfer.files?.[0];
      if (file) {
        void uploadFile(file);
      }
    },
    [isUploading, uploadFile]
  );

  const handleFileChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        void uploadFile(file);
      }
    },
    [uploadFile]
  );

  const openFilePicker = useCallback(() => {
    if (!isUploading) {
      fileInputRef.current?.click();
    }
  }, [isUploading]);

  return (
    <div className={cn('space-y-3', className)}>
      {currentMediaUrl && (
        <div className="relative overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="truncate text-xs font-medium text-[var(--color-text-secondary)]">
              Current {mediaType}
            </span>
            <button
              type="button"
              onClick={handleDelete}
              disabled={isUploading}
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/20 disabled:opacity-50"
            >
              Delete
            </button>
          </div>

          {mediaType === 'image' && (
            <img
              src={currentMediaUrl}
              alt={`${characterSlug} ${mediaType}`}
              className="max-h-48 w-full rounded-lg object-cover"
            />
          )}

          {mediaType === 'video' && (
            <video
              src={currentMediaUrl}
              controls
              playsInline
              className="max-h-48 w-full rounded-lg bg-black"
            />
          )}

          {mediaType === 'audio' && (
            <audio src={currentMediaUrl} controls className="w-full" />
          )}
        </div>
      )}

      <div
        role="button"
        tabIndex={0}
        onClick={openFilePicker}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openFilePicker();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'relative flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-all duration-200',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-purple)]',
          error
            ? 'border-red-500 bg-red-500/5'
            : isDragOver
              ? 'border-[var(--color-accent-purple)] bg-[var(--color-surface-hover)]'
              : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-accent-purple)]/60 hover:bg-[var(--color-surface-hover)]',
          isUploading && 'pointer-events-none opacity-80'
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          className="hidden"
        />

        {isUploading ? (
          <div className="flex w-full max-w-xs flex-col items-center gap-3">
            <svg
              className="h-8 w-8 animate-spin text-[var(--color-accent-purple)]"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <div className="w-full overflow-hidden rounded-full bg-[var(--color-surface-elevated)]">
              <div
                className="h-2 rounded-full bg-gradient-to-r from-[var(--color-accent-purple)] to-[var(--color-accent-pink)] transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="text-xs font-medium text-[var(--color-text-secondary)]">
              Uploading {mediaType}... {uploadProgress}%
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <svg
              className={cn(
                'h-8 w-8 transition-colors',
                isDragOver
                  ? 'text-[var(--color-accent-purple)]'
                  : 'text-[var(--color-text-muted)]'
              )}
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
              />
            </svg>
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              Drop file here or click to browse
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              Max {MAX_SIZE_LABEL[mediaType]} · {mediaType.toUpperCase()}
            </p>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs font-medium text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
