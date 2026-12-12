'use client';

import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { CharacterCard } from './CharacterCard';
import type { Character } from '@/types/character';

// ─────────────────────────────────────────────────────────────
// CharacterGrid — Filterable responsive grid of CharacterCards
// ─────────────────────────────────────────────────────────────

/** Available filter tags */
const FILTER_TAGS = ['All', 'Featured', 'Fantasy', 'Roleplay', 'Premium', 'Lifestyle'] as const;
type FilterTag = (typeof FILTER_TAGS)[number];

export interface CharacterGridProps {
  characters: Character[];
  title?: string;
  subtitle?: string;
  className?: string;
}

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 24, scale: 0.96 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring' as const, stiffness: 300, damping: 24 },
  },
};

export function CharacterGrid({
  characters,
  title,
  subtitle,
  className,
}: CharacterGridProps) {
  const [activeFilter, setActiveFilter] = useState<FilterTag>('All');

  const filteredCharacters = useMemo(() => {
    if (activeFilter === 'All') return characters;
    const tag = activeFilter.toLowerCase();
    return characters.filter((c) => c.tags?.includes(tag));
  }, [characters, activeFilter]);

  return (
    <section className={cn('w-full', className)}>
      {/* ── Section Header ── */}
      {(title || subtitle) && (
        <div className="mb-10 text-center">
          {title && (
            <h2 className="text-3xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="mx-auto mt-3 max-w-2xl text-base text-[var(--color-text-muted)]">
              {subtitle}
            </p>
          )}
        </div>
      )}

      {/* ── Tag Filter Bar ── */}
      <div className="mb-8 flex flex-wrap items-center justify-center gap-2">
        {FILTER_TAGS.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => setActiveFilter(tag)}
            className={cn(
              'rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-purple focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)]',
              activeFilter === tag
                ? 'bg-gradient-to-r from-[var(--color-accent-purple)] to-[var(--color-accent-pink)] text-white shadow-lg shadow-[var(--color-accent-purple)]/25'
                : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
            )}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* ── Empty State ── */}
      {filteredCharacters.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-20 text-center">
          {/* Cat icon (SVG) */}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-10 w-10 text-[var(--color-text-muted)]"
          >
            <path d="M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.76 6.96-.97.1.1.14.26.09.4a3.08 3.08 0 01-.82 1.23L16 10.17V14a6.003 6.003 0 01-8 5.65A6 6 0 014 14v-3.83L.77 6.92a3.08 3.08 0 01-.82-1.23.26.26 0 01.09-.4C1.97 3.5 5.22 4.26 7 6.26A7.08 7.08 0 0112 5z" />
            <circle cx="9" cy="13" r="1" />
            <circle cx="15" cy="13" r="1" />
          </svg>
          <p className="mt-4 text-sm font-medium text-[var(--color-text-secondary)]">
            No characters found
          </p>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
            No characters match the &ldquo;{activeFilter}&rdquo; filter. Try another category!
          </p>
        </div>
      ) : (
        /* ── Character Grid ── */
        <motion.div
          key={activeFilter}
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-50px' }}
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
        >
          {filteredCharacters.map((character) => (
            <motion.div key={character.slug} variants={itemVariants}>
              <CharacterCard character={character} />
            </motion.div>
          ))}
        </motion.div>
      )}
    </section>
  );
}
