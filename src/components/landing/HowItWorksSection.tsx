'use client';

import { useRef, type ReactNode } from 'react';
import { motion, useInView, type Easing } from 'framer-motion';
import { Container } from '@/components/ui/Container';

/* ── SVG icons ─────────────────────────────────────────────── */

function PersonIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-7 w-7"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M20 21a8 8 0 1 0-16 0" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-7 w-7"
    >
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10z" />
      <path d="M8 10h.01M12 10h.01M16 10h.01" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-7 w-7"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7 7-7z" />
    </svg>
  );
}

/* ── Step data ─────────────────────────────────────────────── */

interface Step {
  number: number;
  title: string;
  description: string;
  icon: ReactNode;
}

const steps: Step[] = [
  {
    number: 1,
    title: 'Choose Your Companion',
    description:
      'Browse our collection of unique AI characters, each with their own personality, appearance, and conversation style.',
    icon: <PersonIcon />,
  },
  {
    number: 2,
    title: 'Start a Conversation',
    description:
      'Connect with your chosen AI companion through natural voice or text conversations in real time.',
    icon: <ChatIcon />,
  },
  {
    number: 3,
    title: 'Build a Connection',
    description:
      'Your AI companion remembers your conversations and preferences, creating a personalized experience that evolves over time.',
    icon: <HeartIcon />,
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

const stepVariants = {
  hidden: { opacity: 0, y: 28 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: 0.15 + i * 0.15,
      duration: 0.6,
      ease: cubicEase,
    },
  }),
};

const lineVariants = {
  hidden: { scaleX: 0, opacity: 0 },
  visible: (i: number) => ({
    scaleX: 1,
    opacity: 1,
    transition: {
      delay: 0.3 + i * 0.15,
      duration: 0.5,
      ease: cubicEase,
    },
  }),
};

/* ── Component ─────────────────────────────────────────────── */

export function HowItWorksSection() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="how-it-works" className="relative bg-surface py-24 sm:py-32">
      <Container>
        {/* Section header */}
        <div className="mx-auto max-w-2xl text-center" ref={ref}>
          <motion.h2
            className="text-3xl font-bold tracking-tight text-text-primary sm:text-4xl"
            initial="hidden"
            animate={isInView ? 'visible' : 'hidden'}
            variants={headerVariants}
          >
            How It{' '}
            <span className="bg-gradient-to-r from-accent-purple to-accent-pink bg-clip-text text-transparent">
              Works
            </span>
          </motion.h2>
          <motion.p
            className="mt-4 text-lg text-text-secondary"
            initial={{ opacity: 0, y: 16 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.5, delay: 0.1, ease: cubicEase }}
          >
            Get started in three simple steps — no signup required to explore.
          </motion.p>
        </div>

        {/* Steps */}
        <div className="mt-16 grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-0">
          {steps.map((step, idx) => (
            <div key={step.number} className="relative flex flex-col items-center text-center">
              {/* Connecting line between steps (desktop only) */}
              {idx < steps.length - 1 && (
                <motion.div
                  className="absolute left-[calc(50%+40px)] top-[28px] hidden h-[2px] w-[calc(100%-80px)] origin-left bg-gradient-to-r from-accent-purple/40 to-accent-pink/40 md:block"
                  custom={idx}
                  initial="hidden"
                  animate={isInView ? 'visible' : 'hidden'}
                  variants={lineVariants}
                />
              )}

              {/* Number circle */}
              <motion.div
                className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-accent-purple to-accent-pink shadow-lg shadow-accent-purple/20"
                custom={idx}
                initial="hidden"
                animate={isInView ? 'visible' : 'hidden'}
                variants={stepVariants}
              >
                <span className="text-lg font-bold text-white">{step.number}</span>
              </motion.div>

              {/* Icon */}
              <motion.div
                className="mt-5 flex h-12 w-12 items-center justify-center rounded-xl bg-accent-purple/10 text-accent-purple-light"
                custom={idx}
                initial="hidden"
                animate={isInView ? 'visible' : 'hidden'}
                variants={stepVariants}
              >
                {step.icon}
              </motion.div>

              {/* Text */}
              <motion.h3
                className="mt-4 text-lg font-semibold text-text-primary"
                custom={idx}
                initial="hidden"
                animate={isInView ? 'visible' : 'hidden'}
                variants={stepVariants}
              >
                {step.title}
              </motion.h3>
              <motion.p
                className="mt-2 max-w-xs text-sm leading-relaxed text-text-muted"
                custom={idx}
                initial="hidden"
                animate={isInView ? 'visible' : 'hidden'}
                variants={stepVariants}
              >
                {step.description}
              </motion.p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
