'use client';

import { useRef, type ReactNode } from 'react';
import { motion, useInView, type Easing } from 'framer-motion';
import { Container } from '@/components/ui/Container';

/* ── SVG icons ─────────────────────────────────────────────── */

function VideoIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <rect x="2" y="4" width="14" height="14" rx="2" />
      <path d="m22 7-6 4 6 4V7z" />
    </svg>
  );
}

function MicrophoneIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <line x1="12" y1="22" x2="12" y2="17" />
      <line x1="8" y1="22" x2="16" y2="22" />
    </svg>
  );
}

function FaceIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <circle cx="12" cy="12" r="10" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2" />
      <line x1="9" y1="9" x2="9.01" y2="9" />
      <line x1="15" y1="9" x2="15.01" y2="9" />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d="M12 2 L14 9 L21 9 L15.5 13.5 L17.5 21 L12 16.5 L6.5 21 L8.5 13.5 L3 9 L10 9 Z" />
    </svg>
  );
}

function BrainIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d="M12 2a4 4 0 0 1 4 4c1.7 0 3 1.3 3 3a3 3 0 0 1 1 5.8V18a3 3 0 0 1-3 3h-2" />
      <path d="M12 2a4 4 0 0 0-4 4c-1.7 0-3 1.3-3 3a3 3 0 0 0-1 5.8V18a3 3 0 0 0 3 3h2" />
      <path d="M12 2v20" />
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="8" r="1.5" fill="currentColor" />
      <circle cx="8" cy="12" r="1.5" fill="currentColor" />
      <circle cx="15" cy="10" r="1.5" fill="currentColor" />
      <circle cx="9" cy="16" r="1.5" fill="currentColor" />
    </svg>
  );
}

/* ── Feature data ──────────────────────────────────────────── */

interface Feature {
  icon: ReactNode;
  title: string;
  description: string;
}

const features: Feature[] = [
  {
    icon: <VideoIcon />,
    title: 'Real-Time Video',
    description:
      'Engage in live AI-powered video conversations with responsive avatars that react in real time to what you say.',
  },
  {
    icon: <MicrophoneIcon />,
    title: 'Natural Voice',
    description:
      'Speak naturally and hear lifelike voice responses. Our upcoming voice engine delivers expressive, human-quality audio.',
  },
  {
    icon: <FaceIcon />,
    title: 'Lip Sync & Expressions',
    description:
      'Planned AI-driven lip sync and facial expressions will bring each character to life with nuanced emotional reactions.',
  },
  {
    icon: <SparkleIcon />,
    title: 'Unique Personalities',
    description:
      'Every character is designed with a distinct personality, backstory, and conversation style that evolves over time.',
  },
  {
    icon: <BrainIcon />,
    title: 'Long-Term Memory',
    description:
      'Future memory systems will let your companion remember past conversations, preferences, and shared moments.',
  },
  {
    icon: <PaletteIcon />,
    title: 'Custom Avatars',
    description:
      'Create your own characters with custom appearances, voices, and personalities — a feature on our roadmap.',
  },
];

/* ── Animation config ──────────────────────────────────────── */

const cubicEase: Easing = [0.25, 0.46, 0.45, 0.94];

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: cubicEase,
    },
  },
};

/* ── Component ─────────────────────────────────────────────── */

export function FeaturesSection() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="features" className="relative py-24 sm:py-32">
      <Container>
        {/* Section header */}
        <div className="mx-auto max-w-2xl text-center">
          <motion.h2
            className="text-3xl font-bold tracking-tight text-text-primary sm:text-4xl"
            initial={{ opacity: 0, y: 20 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.5, ease: cubicEase }}
            ref={ref}
          >
            Powered by{' '}
            <span className="bg-gradient-to-r from-accent-purple to-accent-pink bg-clip-text text-transparent">
              Advanced AI
            </span>
          </motion.h2>
          <motion.p
            className="mt-4 text-lg text-text-secondary"
            initial={{ opacity: 0, y: 16 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.5, delay: 0.1, ease: cubicEase }}
          >
            Cutting-edge technology designed to deliver immersive, meaningful
            companionship experiences — many features are actively in
            development.
          </motion.p>
        </div>

        {/* Feature grid */}
        <motion.div
          className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          variants={containerVariants}
          initial="hidden"
          animate={isInView ? 'visible' : 'hidden'}
        >
          {features.map((feature) => (
            <motion.div
              key={feature.title}
              variants={cardVariants}
              className="group relative rounded-2xl border border-border-subtle bg-surface p-6 transition-all duration-300 hover:border-border hover:bg-surface-hover hover:shadow-lg hover:shadow-accent-purple/[0.03]"
            >
              {/* Left accent bar on hover */}
              <div className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-gradient-to-b from-accent-purple to-accent-pink opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

              {/* Icon */}
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-purple/10 text-accent-purple-light transition-colors group-hover:bg-accent-purple/15">
                {feature.icon}
              </div>

              {/* Title */}
              <h3 className="mt-4 text-lg font-semibold text-text-primary">
                {feature.title}
              </h3>

              {/* Description */}
              <p className="mt-2 text-sm leading-relaxed text-text-muted">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </Container>
    </section>
  );
}
