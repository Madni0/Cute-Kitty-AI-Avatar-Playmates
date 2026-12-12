'use client';

import { useRef, useState } from 'react';
import { motion, AnimatePresence, useInView, type Easing } from 'framer-motion';
import { Container } from '@/components/ui/Container';

/* ── FAQ data ──────────────────────────────────────────────── */

interface FAQItem {
  question: string;
  answer: string;
}

const faqItems: FAQItem[] = [
  {
    question: 'What is Cute Kitty – AI Avatar Playmates?',
    answer:
      'A premium AI companion platform where you can interact with unique AI characters through real-time video, voice, and text conversations. Each character has a distinct personality and appearance.',
  },
  {
    question: 'Are the AI characters real people?',
    answer:
      'No. All characters are entirely AI-generated digital avatars. They are fictional adult characters powered by advanced AI technology.',
  },
  {
    question: 'What technology powers the conversations?',
    answer:
      'Our platform uses state-of-the-art language models, voice synthesis, and real-time video rendering to create immersive conversation experiences. Some features are actively in development.',
  },
  {
    question: 'Is my conversation data private?',
    answer:
      'We take privacy seriously. Your conversations are encrypted and stored securely. We do not share your personal data or conversation history with third parties.',
  },
  {
    question: 'Can I create my own custom character?',
    answer:
      'Custom character creation is on our roadmap and will be available in a future update. Stay tuned for announcements.',
  },
  {
    question: 'What subscription plans are available?',
    answer:
      'We will offer Free, Premium, and Ultimate plans. Pricing details will be announced soon. You can start exploring with the free plan.',
  },
];

/* ── Icons ─────────────────────────────────────────────────── */

function PlusMinusIcon({ isOpen }: { isOpen: boolean }) {
  return (
    <div className="relative flex h-5 w-5 shrink-0 items-center justify-center">
      {/* Horizontal line (always visible) */}
      <span className="absolute h-[2px] w-4 rounded-full bg-text-muted transition-colors group-hover:bg-text-secondary" />
      {/* Vertical line (rotates away when open) */}
      <motion.span
        className="absolute h-[2px] w-4 rounded-full bg-text-muted transition-colors group-hover:bg-text-secondary"
        animate={{ rotate: isOpen ? 90 : 0, opacity: isOpen ? 0 : 1 }}
        transition={{ duration: 0.2 }}
      />
    </div>
  );
}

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

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: 0.1 + i * 0.08,
      duration: 0.5,
      ease: cubicEase,
    },
  }),
};

const contentVariants = {
  collapsed: {
    height: 0,
    opacity: 0,
    transition: { duration: 0.3, ease: cubicEase },
  },
  expanded: {
    height: 'auto' as const,
    opacity: 1,
    transition: { duration: 0.35, ease: cubicEase },
  },
};

/* ── Component ─────────────────────────────────────────────── */

export function FAQSection() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggle = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  return (
    <section id="faq" className="relative bg-surface py-24 sm:py-32">
      <Container>
        {/* Section header */}
        <div className="mx-auto max-w-2xl text-center" ref={ref}>
          <motion.h2
            className="text-3xl font-bold tracking-tight text-text-primary sm:text-4xl"
            initial="hidden"
            animate={isInView ? 'visible' : 'hidden'}
            variants={headerVariants}
          >
            Frequently Asked{' '}
            <span className="bg-gradient-to-r from-accent-purple to-accent-pink bg-clip-text text-transparent">
              Questions
            </span>
          </motion.h2>
          <motion.p
            className="mt-4 text-lg text-text-secondary"
            initial={{ opacity: 0, y: 16 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.5, delay: 0.1, ease: cubicEase }}
          >
            Everything you need to know about the platform.
          </motion.p>
        </div>

        {/* FAQ items */}
        <div className="mx-auto mt-14 max-w-3xl divide-y divide-border-subtle">
          {faqItems.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <motion.div
                key={idx}
                custom={idx}
                initial="hidden"
                animate={isInView ? 'visible' : 'hidden'}
                variants={itemVariants}
              >
                <button
                  type="button"
                  onClick={() => toggle(idx)}
                  className="group flex w-full items-center justify-between gap-4 py-5 text-left transition-colors"
                  aria-expanded={isOpen}
                >
                  <span className="text-base font-medium text-text-primary group-hover:text-accent-purple-light sm:text-lg">
                    {item.question}
                  </span>
                  <PlusMinusIcon isOpen={isOpen} />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      key="content"
                      initial="collapsed"
                      animate="expanded"
                      exit="collapsed"
                      variants={contentVariants}
                      className="overflow-hidden"
                    >
                      <p className="pb-5 text-sm leading-relaxed text-text-muted sm:text-base">
                        {item.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
