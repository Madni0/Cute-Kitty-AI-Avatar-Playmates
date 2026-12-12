# Cute Kitty – AI Avatar Playmates

Premium AI companion platform with real-time video conversations, natural voice interactions, and personality-driven characters.

## Getting Started

### Prerequisites

- Node.js 18+ (LTS recommended)
- npm 9+

### Installation

```bash
# Install dependencies
npm install

# Copy environment configuration
cp .env.example .env.local
# Edit .env.local with your values

# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server (localhost:3000) |
| `npm run build` | Create optimized production build |
| `npm start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run type-check` | Run TypeScript type checking |

## Project Structure

```
src/
├── app/                          # Next.js App Router
│   ├── (auth)/                   # Authentication pages
│   │   ├── login/
│   │   ├── register/
│   │   └── forgot-password/
│   ├── admin/                    # Admin dashboard
│   │   ├── characters/
│   │   ├── users/
│   │   └── subscriptions/
│   ├── dashboard/                # User dashboard
│   │   ├── characters/
│   │   ├── conversations/
│   │   ├── settings/
│   │   └── subscription/
│   ├── api/                      # API route handlers
│   │   ├── auth/
│   │   ├── characters/
│   │   ├── conversations/
│   │   └── subscriptions/
│   ├── globals.css               # Global styles & design system
│   ├── layout.tsx                # Root layout
│   └── page.tsx                  # Landing page
├── components/
│   ├── ui/                       # Reusable UI primitives
│   │   ├── Badge.tsx
│   │   ├── Button.tsx
│   │   ├── Card.tsx
│   │   ├── Container.tsx
│   │   ├── Input.tsx
│   │   └── Skeleton.tsx
│   ├── layout/                   # Layout components
│   │   ├── Header.tsx
│   │   └── Footer.tsx
│   ├── characters/               # Character components
│   │   ├── CharacterCard.tsx
│   │   └── CharacterGrid.tsx
│   ├── landing/                  # Landing page sections
│   │   ├── HeroSection.tsx
│   │   ├── FeaturesSection.tsx
│   │   └── CTASection.tsx
│   ├── dashboard/                # Dashboard components (future)
│   ├── admin/                    # Admin components (future)
│   └── auth/                     # Auth components (future)
├── config/
│   ├── characters.ts             # Official character registry
│   └── site.ts                   # Site configuration
├── hooks/                        # Custom React hooks (future)
├── lib/
│   ├── animations.ts             # Framer Motion variants
│   ├── auth.ts                   # Auth utilities (placeholder)
│   ├── db.ts                     # Database config (placeholder)
│   └── utils.ts                  # General utilities
├── services/
│   ├── ai/                       # AI backend service (placeholder)
│   ├── realtime/                 # WebRTC service (placeholder)
│   ├── storage/                  # S3 storage service (placeholder)
│   └── subscription/             # Payment service (placeholder)
├── styles/                       # Additional styles (future)
└── types/
    ├── api.ts                    # API response types
    ├── character.ts              # Character types
    ├── conversation.ts           # Conversation types
    ├── subscription.ts           # Subscription types
    └── user.ts                   # User types

public/
└── assets/
    ├── brand/                    # Brand assets
    └── characters/               # Character media
        ├── cute-kitty/
        ├── date-mate/
        ├── fairy-roleplay/
        ├── girlfriend/
        ├── lingerie-model-mature/
        ├── lingerie-model-young/
        ├── office-girl/
        ├── poolside-playmate/
        ├── space-fantasy/
        ├── vegas-showgirl/
        ├── cali-girl/
        └── irish-waitress/
```

## Technology Stack

| Technology | Purpose |
|------------|---------|
| Next.js 16 (App Router) | React framework |
| TypeScript 7 | Type safety |
| Tailwind CSS 4 | Styling |
| Framer Motion 14 | Animations |
| PostgreSQL | Database (future) |
| Python FastAPI | AI backend (future) |

## Character System

Twelve official characters are defined in `src/config/characters.ts`. Each character has:

- Unique slug identifier
- Display name
- Description
- Status (available / coming-soon / premium / disabled)
- Placeholder for personality, voice config, AI config, and behavior instructions

**To add character images:** Place `profile.webp` in the corresponding `public/assets/characters/<slug>/` directory.

## Design System

The dark premium theme is defined via CSS custom properties in `globals.css`:

| Token | Value | Usage |
|-------|-------|-------|
| `--color-background` | `#0a0a0f` | Page background |
| `--color-surface` | `#12121a` | Card backgrounds |
| `--color-accent-purple` | `#9333ea` | Primary accent |
| `--color-accent-pink` | `#ec4899` | Secondary accent |

## Environment Variables

See `.env.example` for all configurable values.

## Development Phases

- **Phase 01** ✅ Project foundation, architecture, design system
- **Phase 02** 🔜 Authentication, database integration
- **Phase 03** 🔜 Character detail pages, AI backend connection
- **Phase 04** 🔜 Real-time communication, voice/video
- **Phase 05** 🔜 Subscription system, payment integration
- **Phase 06** 🔜 Admin dashboard, content management
