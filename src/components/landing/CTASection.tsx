'use client';

import { useRef } from 'react';
import { motion, useInView, type Easing } from 'framer-motion';
import Link from 'next/link';
import { Container } from '@/components/ui/Container';

const cubicEase: Easing = [0.25, 0.46, 0.45, 0.94];

export function CTASection() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <section className="relative overflow-hidden py-24 sm:py-32">
      {/* Background surface */}
      <div className="absolute inset-0" aria-hidden="true">
        {/* Large radial glow — center */}
        <div className="absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-purple/8 blur-[180px]" />
        {/* Purple accent — top right */}
        <div className="absolute -right-16 -top-16 h-[350px] w-[350px] rounded-full bg-accent-purple/6 blur-[120px]" />
        {/* Pink accent — bottom left */}
        <div className="absolute -bottom-16 -left-16 h-[300px] w-[300px] rounded-full bg-accent-pink/5 blur-[100px]" />
      </div>

      {/* Decorative border lines */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-purple/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-accent-pink/15 to-transparent" />

      <Container className="relative z-10">
        <motion.div
          ref={ref}
          className="mx-auto max-w-2xl text-center"
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, ease: cubicEase }}
        >
          <h2 className="text-3xl font-bold tracking-tight text-text-primary sm:text-4xl lg:text-5xl">
            Ready to Meet Your{' '}
            <span className="bg-gradient-to-r from-accent-purple via-accent-purple-light to-accent-pink bg-clip-text text-transparent">
              AI Companion
            </span>
            ?
          </h2>

          <p className="mt-6 text-lg leading-relaxed text-text-secondary">
            Explore the future of AI-powered companionship. Start chatting with
            your favorite character today — completely free, no signup required.
          </p>

          <motion.div
            className="mt-10 flex flex-wrap items-center justify-center gap-4"
            initial={{ opacity: 0, y: 12 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.5, delay: 0.2, ease: cubicEase }}
          >
            <Link
              href="#characters"
              className="relative inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-accent-purple to-accent-pink px-8 text-base font-medium text-white shadow-lg shadow-accent-purple/25 transition-all duration-200 hover:shadow-xl hover:shadow-accent-purple/40 hover:brightness-110"
            >
              Get Started Free
            </Link>
            <Link
              href="#pricing"
              className="relative inline-flex h-12 items-center justify-center rounded-xl border border-border bg-transparent px-8 text-base font-medium text-text-secondary transition-all duration-200 hover:border-border hover:bg-surface hover:text-text-primary"
            >
              View Plans
            </Link>
          </motion.div>
        </motion.div>
      </Container>
    </section>
  );
}
