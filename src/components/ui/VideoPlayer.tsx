'use client';

import { useCallback, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface VideoPlayerProps {
  src: string;
  poster?: string;
  className?: string;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  controls?: boolean;
}

export function VideoPlayer({
  src,
  poster,
  className,
  autoPlay = false,
  muted = true,
  loop = true,
  controls = true,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState<boolean>(autoPlay);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<boolean>(false);

  const togglePlay = useCallback(async () => {
    const video = videoRef.current;
    if (!video || error) return;

    if (video.paused || video.ended) {
      try {
        setLoading(true);
        await video.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      } finally {
        setLoading(false);
      }
    } else {
      video.pause();
      setPlaying(false);
    }
  }, [error]);

  const handleRetry = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    setError(false);
    setLoading(true);
    video.load();
  }, []);

  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)]',
        className
      )}
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        autoPlay={autoPlay}
        muted={muted}
        loop={loop}
        controls={controls && !error}
        playsInline
        preload="none"
        onClick={!controls ? togglePlay : undefined}
        onPlay={() => {
          setPlaying(true);
          setLoading(false);
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onWaiting={() => setLoading(true)}
        onCanPlay={() => setLoading(false)}
        onLoadedData={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setPlaying(false);
          setError(true);
        }}
        className="h-full w-full object-cover"
      />

      {/* Play / Pause center overlay when not errored */}
      {!error && !loading && (!playing || !controls) && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause video' : 'Play video'}
          className={cn(
            'absolute inset-0 flex items-center justify-center bg-black/25 transition-opacity duration-200 focus:outline-none',
            playing ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
          )}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/20 bg-[var(--color-surface-elevated)]/90 text-[var(--color-text-primary)] shadow-lg backdrop-blur-sm transition-transform duration-150 hover:scale-105">
            {playing ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-6 w-6"
                aria-hidden="true"
              >
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="ml-0.5 h-6 w-6"
                aria-hidden="true"
              >
                <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z" />
              </svg>
            )}
          </span>
        </button>
      )}

      {/* Loading spinner overlay */}
      {loading && !error && (
        <div
          aria-label="Loading video"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40"
        >
          <svg
            className="h-9 w-9 animate-spin text-[var(--color-accent-purple)]"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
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
        </div>
      )}

      {/* Error state with retry button */}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--color-surface)] p-4 text-center">
          <p className="text-sm font-medium text-[var(--color-text-secondary)]">
            Failed to load video
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-hover)]"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
