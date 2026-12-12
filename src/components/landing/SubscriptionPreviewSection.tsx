'use client';

import { useRef, type ReactNode } from 'react';
import { motion, useInView, type Easing } from 'framer-motion';
import { Container } from '@/components/ui/Container';
import { Badge } from '@/components/ui/Badge';
import Link from 'next/link';

/* ── SVG check icon ────────────────────────────────────────── */

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ?? 'h-4 w-4'}
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

/* ── Plan data ─────────────────────────────────────────────── */

interface Plan {
  name: string;
  badge?: string;
  badgeVariant?: 'default' | 'secondary' | 'success' | 'warning' | 'premium';
  price: string;
  priceSubtext: string;
  description: string;
  features: string[];
  cta: string;
  highlighted: boolean;
}

const plans: Plan[] = [
  {
    name: 'Free',
    price: 'Free',
    priceSubtext: 'No credit card required',
    description: 'Get started and explore the platform with basic features.',
    features: [
      '3 AI characters',
      'Text chat conversations',
      'Basic conversation memory',
      'Community access',
    ],
    cta: 'Get Started',
    highlighted: false,
  },
  {
    name: 'Premium',
    badge: 'Most Popular',
    badgeVariant: 'premium',
    price: 'Coming Soon',
    priceSubtext: 'Pricing announced at launch',
    description: 'Unlock the full experience with all characters and features.',
    features: [
      'All 12 AI characters',
      'Voice chat conversations',
      'Real-time video calls',
      'Long-term memory',
      'Priority response speed',
      'Early access to new features',
    ],
    cta: 'Join Waitlist',
    highlighted: true,
  },
  {
    name: 'Ultimate',
    badge: 'For Power Users',
    badgeVariant: 'secondary',
    price: 'Coming Soon',
    priceSubtext: 'Pricing announced at launch',
    description: 'Everything in Premium plus advanced customization and support.',
    features: [
      'Everything in Premium',
      'Custom avatar creation',
      'API access',
      'Dedicated support',
      'Extended memory capacity',
      'Beta feature previews',
    ],
    cta: 'Join Waitlist',
    highlighted: false,
  },
];

/* ── Animation config ──────────────────────────────────────── */

const cubicEase: Easing = [0.25, 0.46, 0.45, 0.94];

const headerVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: cubicEase },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 32 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: 0.1 + i * 0.12,
      duration: 0.6,
      ease: cubicEase,
    },
  }),
};

/* ── Component ─────────────────────────────────────────────── */

export function SubscriptionPreviewSection() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="pricing" className="relative py-24 sm:py-32">
      {/* Background accents */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 left-1/2 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-accent-purple/5 blur-[160px]" />
      </div>

      <Container className="relative z-10">
        {/* Section header */}
        <div className="mx-auto max-w-2xl text-center" ref={ref}>
          <motion.h2
            className="text-3xl font-bold tracking-tight text-text-primary sm:text-4xl"
            initial="hidden"
            animate={isInView ? 'visible' : 'hidden'}
            variants={headerVariants}
          >
            Simple, Transparent{' '}
            <span className="bg-gradient-to-r from-accent-purple to-accent-pink bg-clip-text text-transparent">
              Pricing
            </span>
          </motion.h2>
          <motion.p
            className="mt-4 text-lg text-text-secondary"
            initial={{ opacity: 0, y: 16 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.5, delay: 0.1, ease: cubicEase }}
          >
            Start for free, upgrade when you&apos;re ready. No hidden fees, no
            surprises.
          </motion.p>
        </div>

        {/* Plan cards */}
        <div className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-3 md:items-start">
          {plans.map((plan, idx) => (
            <motion.div
              key={plan.name}
              custom={idx}
              initial="hidden"
              animate={isInView ? 'visible' : 'hidden'}
              variants={cardVariants}
              className={`relative flex flex-col rounded-2xl border p-6 transition-colors sm:p-8 ${
                plan.highlighted
                  ? 'border-accent-purple/40 bg-surface shadow-xl shadow-accent-purple/10 md:-mt-4 md:pb-10'
                  : 'border-border-subtle bg-surface hover:border-border'
              }`}
            >
              {/* Badge */}
              {plan.badge && (
                <div className="mb-4">
                  <Badge variant={plan.badgeVariant}>{plan.badge}</Badge>
                </div>
              )}

              {/* Plan name */}
              <h3 className="text-xl font-semibold text-text-primary">
                {plan.name}
              </h3>
              <p className="mt-1 text-sm text-text-muted">{plan.description}</p>

              {/* Price */}
              <div className="mt-6">
                <span
                  className={`text-3xl font-bold ${
                    plan.highlighted
                      ? 'bg-gradient-to-r from-accent-purple to-accent-pink bg-clip-text text-transparent'
                      : 'text-text-primary'
                  }`}
                >
                  {plan.price}
                </span>
                <p className="mt-1 text-xs text-text-muted">
                  {plan.priceSubtext}
                </p>
              </div>

              {/* Divider */}
              <div className="my-6 h-px bg-border-subtle" />

              {/* Feature list */}
              <ul className="flex-1 space-y-3">
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-3 text-sm text-text-secondary"
                  >
                    <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              {/* CTA */}
              <div className="mt-8">
                <Link
                  href="#characters"
                  className={`inline-flex h-11 w-full items-center justify-center rounded-xl text-sm font-medium transition-all duration-200 ${
                    plan.highlighted
                      ? 'bg-gradient-to-r from-accent-purple to-accent-pink text-white shadow-lg shadow-accent-purple/25 hover:shadow-accent-purple/40 hover:brightness-110'
                      : 'border border-border bg-surface-hover text-text-primary hover:bg-surface-elevated hover:border-border'
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
      </Container>
    </section>
  );
}
