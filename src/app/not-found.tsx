import Link from 'next/link';
import { Container } from '@/components/ui/Container';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background">
      <Container className="flex flex-col items-center text-center">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-surface border border-border-subtle">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-accent-purple">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
            <path d="M8 11h6" />
          </svg>
        </div>
        <h1 className="text-4xl font-bold text-text-primary">404</h1>
        <p className="mt-2 text-lg text-text-secondary">Page not found</p>
        <p className="mt-4 max-w-md text-sm text-text-muted">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-accent-purple to-accent-pink px-6 text-sm font-medium text-white shadow-lg shadow-accent-purple/20 transition-all hover:shadow-accent-purple/40 hover:brightness-110"
        >
          Back to Home
        </Link>
      </Container>
    </div>
  );
}
