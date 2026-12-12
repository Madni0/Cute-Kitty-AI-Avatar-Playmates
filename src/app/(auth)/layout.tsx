'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { siteConfig } from '@/config/site';
import { RedirectIfSignedIn } from '@/components/auth/RedirectIfSignedIn';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-background">
      <RedirectIfSignedIn />
      {/* Animated gradient orbs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <motion.div
          className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-accent-purple/8 blur-[120px]"
          animate={{
            x: [0, 30, -20, 0],
            y: [0, -20, 30, 0],
            scale: [1, 1.1, 0.95, 1],
          }}
          transition={{
            duration: 20,
            repeat: Infinity,
            ease: 'linear',
          }}
        />
        <motion.div
          className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-accent-pink/8 blur-[120px]"
          animate={{
            x: [0, -30, 20, 0],
            y: [0, 20, -30, 0],
            scale: [1, 0.95, 1.1, 1],
          }}
          transition={{
            duration: 24,
            repeat: Infinity,
            ease: 'linear',
          }}
        />
      </div>

      {/* Logo / Brand */}
      <motion.div
        className="relative z-10 mb-8"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as const }}
      >
        <Link
          href="/"
          className="flex items-center gap-2.5 transition-opacity hover:opacity-80"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="url(#auth-logo-gradient)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <defs>
              <linearGradient id="auth-logo-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--color-accent-purple)" />
                <stop offset="100%" stopColor="var(--color-accent-pink)" />
              </linearGradient>
            </defs>
            <path d="M12 5c-3.87 0-7 3.13-7 7v5c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2v-5c0-3.87-3.13-7-7-7z" />
            <path d="M5 12V4l3.5 3" />
            <path d="M19 12V4l-3.5 3" />
            <circle cx="9.5" cy="13" r="1" fill="url(#auth-logo-gradient)" stroke="none" />
            <circle cx="14.5" cy="13" r="1" fill="url(#auth-logo-gradient)" stroke="none" />
            <path d="M10 16.5c0 .83.67 1.5 1.5 1.5h1c.83 0 1.5-.67 1.5-1.5" />
          </svg>
          <span className="bg-gradient-to-r from-accent-purple to-accent-pink bg-clip-text text-xl font-bold text-transparent">
            Cute Kitty
          </span>
        </Link>
      </motion.div>

      {/* Page content */}
      <motion.div
        className="relative z-10 w-full max-w-md px-4"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1, ease: [0.25, 0.46, 0.45, 0.94] as const }}
      >
        {children}
      </motion.div>

      {/* Back to home */}
      <motion.div
        className="relative z-10 mt-8 text-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.3 }}
      >
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-text-muted transition-colors hover:text-text-secondary"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5" />
            <path d="M12 19l-7-7 7-7" />
          </svg>
          Back to Home
        </Link>
      </motion.div>
    </div>
  );
}
