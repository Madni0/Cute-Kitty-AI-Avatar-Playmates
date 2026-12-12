'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="dark">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[#0a0a0f] text-[#f0f0f5]">
        <div className="flex flex-col items-center text-center px-4">
          <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-[#12121a] border border-[#1e1e30]">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-[#ef4444]">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold">Something went wrong</h1>
          <p className="mt-2 max-w-md text-sm text-[#a0a0b8]">
            An unexpected error occurred. Please try again.
          </p>
          {error.digest && (
            <p className="mt-2 text-xs text-[#6b6b82]">
              Error ID: {error.digest}
            </p>
          )}
          <button
            onClick={reset}
            className="mt-8 inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#9333ea] to-[#ec4899] px-6 text-sm font-medium text-white shadow-lg transition-all hover:brightness-110"
          >
            Try Again
          </button>
        </div>
      </body>
    </html>
  );
}
