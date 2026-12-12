'use client';

import { motion, type Easing } from 'framer-motion';
import Link from 'next/link';
import { Container } from '@/components/ui/Container';

/* â”€â”€ Animation config â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

const cubicEase: Easing = [0.25, 0.46, 0.45, 0.94];

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: 0.2 + i * 0.15,
      duration: 0.7,
      ease: cubicEase,
    },
  }),
};

/* â”€â”€ Orb data â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

interface OrbConfig {
  className: string;
  animate: Record<string, number[]>;
  transition: { delay: number; duration: number };
}

const orbs: OrbConfig[] = [
  {
    className:
      'absolute -top-32 -right-32 h-[520px] w-[520px] rounded-full bg-accent-purple/15 blur-[140px]',
    animate: {
      y: [0, -25, 0],
      x: [0, 15, 0],
      scale: [1, 1.06, 1],
    },
    transition: { delay: 0, duration: 8 },
  },
  {
    className:
      'absolute -bottom-28 -left-28 h-[420px] w-[420px] rounded-full bg-accent-pink/12 blur-[120px]',
    animate: {
      y: [0, -18, 0],
      x: [0, -12, 0],
      scale: [1, 1.04, 1],
    },
    transition: { delay: 2, duration: 10 },
  },
  {
    className:
      'absolute top-1/3 left-1/4 h-[280px] w-[280px] rounded-full bg-gradient-to-br from-accent-purple-dark/10 to-accent-pink/8 blur-[100px]',
    animate: {
      y: [0, -14, 0],
      x: [0, 10, 0],
      scale: [1, 1.05, 1],
    },
    transition: { delay: 1, duration: 7 },
  },
];

/* â”€â”€ Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

export function HeroSection() {
  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden pt-28 pb-16 sm:pt-32">
      {/* â”€â”€ Animated background orbs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {orbs.map((orb, idx) => (
          <motion.div
            key={idx}
            className={orb.className}
            animate={orb.animate}
            transition={{
              delay: orb.transition.delay,
              duration: orb.transition.duration,
              repeat: Infinity,
              ease: 'easeInOut' as const,
            }}
          />
        ))}

        {/* Subtle radial gradient overlay for depth */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,var(--color-accent-purple)/6,transparent)]" />
      </div>

      {/* â”€â”€ Content â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <Container className="relative z-10 flex flex-col items-center text-center">
        {/* Headline */}
        <motion.h1
          className="text-5xl font-bold leading-[1.1] tracking-tight sm:text-6xl md:text-7xl lg:text-7xl xl:text-8xl"
          custom={0}
          initial="hidden"
          animate="visible"
          variants={fadeUp}
        >
          <span className="block text-text-primary">Meet Your AI</span>
          <span className="block bg-gradient-to-r from-accent-purple via-accent-purple-light to-accent-pink bg-clip-text text-transparent">
            Companion
          </span>
        </motion.h1>

        {/* Tagline */}
        <motion.p
          className="mt-5 max-w-2xl text-lg leading-relaxed text-text-secondary sm:text-xl"
          custom={1}
          initial="hidden"
          animate="visible"
          variants={fadeUp}
        >
          Experience lifelike AI companions with unique personalities, real-time
          video conversations, and natural voice interactions â€” powered by
          cutting-edge artificial intelligence.
        </motion.p>

        {/* CTAs */}
        <motion.div
          className="mt-8 flex flex-wrap items-center justify-center gap-4"
          custom={2}
          initial="hidden"
          animate="visible"
          variants={fadeUp}
        >
          <Link
            href="#characters"
            className="relative inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-accent-purple to-accent-pink px-7 text-base font-medium text-white shadow-lg shadow-accent-purple/25 transition-all duration-200 hover:shadow-xl hover:shadow-accent-purple/40 hover:brightness-110"
          >
            Explore Characters
          </Link>
          <Link
            href="#how-it-works"
            className="relative inline-flex h-12 items-center justify-center rounded-xl border border-border bg-transparent px-7 text-base font-medium text-text-secondary transition-all duration-200 hover:border-border hover:bg-surface hover:text-text-primary"
          >
            See How It Works
          </Link>
        </motion.div>

        {/* Scroll indicator */}
        <motion.div
          className="mt-12 flex flex-col items-center gap-2 text-text-muted"
          custom={3}
          initial="hidden"
          animate="visible"
          variants={fadeUp}
        >
          <span className="text-xs uppercase tracking-widest">Scroll to explore</span>
          <motion.div
            className="h-6 w-[1px] bg-gradient-to-b from-text-muted/60 to-transparent"
            animate={{ scaleY: [0.5, 1, 0.5], opacity: [0.3, 0.8, 0.3] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' as const }}
          />
        </motion.div>
      </Container>
    </section>
  );
}
