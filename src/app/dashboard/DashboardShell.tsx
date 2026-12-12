'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navigationLinks, siteConfig } from '@/config/site';
import { cn } from '@/lib/utils';
import { LogoutButton } from '@/components/auth/LogoutButton';
import { VerifyEmailBanner } from '@/components/auth/VerifyEmailBanner';

/* ------------------------------------------------------------------ */
/*  SVG Icon Components                                                */
/* ------------------------------------------------------------------ */

function IconOverview({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="7" height="7" rx="1.5" />
      <rect x="11" y="2" width="7" height="7" rx="1.5" />
      <rect x="2" y="11" width="7" height="7" rx="1.5" />
      <rect x="11" y="11" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function IconCharacters({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="7" cy="6" r="3" />
      <path d="M1 17v-1a4 4 0 014-4h4a4 4 0 014 4v1" />
      <circle cx="15" cy="5" r="2.5" />
      <path d="M15 10.5a3.5 3.5 0 013.5 3.5v1" />
    </svg>
  );
}

function IconConversations({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 4h14a1 1 0 011 1v8a1 1 0 01-1 1h-4l-3 3-3-3H3a1 1 0 01-1-1V5a1 1 0 011-1z" />
      <path d="M6 8h8M6 11h5" />
    </svg>
  );
}

function IconSubscription({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 2l2.09 4.26L17 7.27l-3.5 3.41.82 4.82L10 13.4l-4.32 2.1.82-4.82L3 7.27l4.91-1.01L10 2z" />
    </svg>
  );
}

function IconSettings({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="10" cy="10" r="2.5" />
      <path d="M16.5 12.5a1.5 1.5 0 00.3 1.65l.05.05a1.82 1.82 0 01-1.29 3.11 1.82 1.82 0 01-1.29-.53l-.05-.05a1.5 1.5 0 00-1.65-.3 1.5 1.5 0 00-.91 1.37V18a1.82 1.82 0 01-3.64 0v-.1a1.5 1.5 0 00-.98-1.37 1.5 1.5 0 00-1.65.3l-.05.05A1.82 1.82 0 012.7 15.6l.05-.05a1.5 1.5 0 00.3-1.65 1.5 1.5 0 00-1.37-.91H1.5a1.82 1.82 0 010-3.64h.1a1.5 1.5 0 001.37-.98 1.5 1.5 0 00-.3-1.65l-.05-.05A1.82 1.82 0 014.4 4.03l.05.05a1.5 1.5 0 001.65.3h.07A1.5 1.5 0 007.09 3.1V2.82a1.82 1.82 0 013.64 0v.1a1.5 1.5 0 00.91 1.37 1.5 1.5 0 001.65-.3l.05-.05a1.82 1.82 0 012.58 2.58l-.05.05a1.5 1.5 0 00-.3 1.65v.07a1.5 1.5 0 001.37.91h.28a1.82 1.82 0 010 3.64h-.1a1.5 1.5 0 00-1.37.91z" />
    </svg>
  );
}

function IconHome({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10l7-7 7 7" />
      <path d="M5 8v8a1 1 0 001 1h3v-4h2v4h3a1 1 0 001-1V8" />
    </svg>
  );
}

function IconSparkle({ className }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <path d="M8 0l1.5 4.5L14 6l-4.5 1.5L8 12l-1.5-4.5L2 6l4.5-1.5L8 0z" />
      <path d="M13 9l.75 2.25L16 12l-2.25.75L13 15l-.75-2.25L10 12l2.25-.75L13 9z" opacity="0.6" />
    </svg>
  );
}

const NAV_ICONS: Record<string, React.FC<{ className?: string }>> = {
  Overview: IconOverview,
  Characters: IconCharacters,
  Conversations: IconConversations,
  Memory: IconSparkle,
  Favorites: IconSparkle,
  Personalization: IconSettings,
  Profile: IconCharacters,
  Notifications: IconConversations,
  Privacy: IconSettings,
  Subscription: IconSubscription,
  Settings: IconSettings,
};

export interface ShellUser {
  displayName: string | null;
  email: string;
  avatarUrl?: string | null;
  needsEmailVerification: boolean;
}

export default function DashboardShell({
  children,
  user,
}: {
  children: React.ReactNode;
  user: ShellUser;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen bg-[var(--color-background)]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[var(--color-border-subtle)] bg-[var(--color-surface)] transition-transform duration-300 ease-[cubic-bezier(0.25,0.46,0.45,0.94)] lg:static lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Sidebar header */}
        <div className="flex h-16 items-center gap-2.5 border-b border-[var(--color-border-subtle)] px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent-purple to-accent-pink">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="white">
              <path d="M8 1C4.5 1 2 4 2 7c0 2 .8 3.5 2 4.5V14l2.5-1.5C7 12.8 7.5 13 8 13c3.5 0 6-2.5 6-6S11.5 1 8 1z" />
            </svg>
          </div>
          <span className="bg-gradient-to-r from-accent-purple to-accent-pink bg-clip-text text-sm font-bold text-transparent">
            {siteConfig.name}
          </span>
        </div>

        {/* User avatar placeholder */}
        <div className="flex items-center gap-3 border-b border-[var(--color-border-subtle)] px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-accent-purple to-accent-pink text-sm font-bold text-white">
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" />
            ) : (
              (user.displayName || user.email).slice(0, 1).toUpperCase()
            )}
          </div>
          <div className="flex flex-col">
            <span className="max-w-[9.5rem] truncate text-sm font-medium text-[var(--color-text-primary)]">
              {user.displayName || 'Account'}
            </span>
            <span className="max-w-[9.5rem] truncate text-xs text-[var(--color-text-muted)]">
              {user.email}
            </span>
          </div>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="flex flex-col gap-1">
            {navigationLinks.dashboard.map((link) => {
              const isActive = pathname === link.href;
              const Icon = NAV_ICONS[link.label];
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
                      isActive
                        ? 'bg-accent-purple/15 text-[var(--color-accent-purple-light)]'
                        : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]'
                    )}
                  >
                    {Icon && (
                      <Icon
                        className={cn(
                          'shrink-0 transition-colors duration-200',
                          isActive
                            ? 'text-[var(--color-accent-purple-light)]'
                            : 'text-[var(--color-text-muted)]'
                        )}
                      />
                    )}
                    {link.label}
                    {isActive && (
                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[var(--color-accent-purple-light)]" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Upgrade CTA card */}
        <div className="px-3 pb-2">
          <div className="rounded-xl bg-gradient-to-br from-accent-purple/20 via-accent-pink/10 to-accent-purple/5 border border-accent-purple/20 p-4">
            <div className="mb-2 flex items-center gap-2">
              <IconSparkle className="text-[var(--color-accent-purple-light)]" />
              <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                Your plan
              </span>
            </div>
            <p className="mb-3 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
              Plan packages are pending configuration. See your current allowance.
            </p>
            <Link
              href="/dashboard/subscription"
              onClick={() => setSidebarOpen(false)}
              className="inline-flex h-7 items-center rounded-lg bg-gradient-to-r from-accent-purple to-accent-pink px-3 text-[11px] font-semibold text-white transition-all hover:brightness-110"
            >
              View details
            </Link>
          </div>
        </div>

        {/* Sidebar footer */}
        <div className="border-t border-[var(--color-border-subtle)] px-3 py-3">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
          >
            <IconHome className="shrink-0" />
            Back to Home
          </Link>
          <LogoutButton className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]" />
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header */}
        <header className="flex h-14 items-center border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
            aria-label="Open sidebar"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M3 5h14M3 10h14M3 15h14" />
            </svg>
          </button>
          <span className="ml-3 text-sm font-semibold text-[var(--color-text-primary)]">
            Dashboard
          </span>
        </header>

        {user.needsEmailVerification && <VerifyEmailBanner />}

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
