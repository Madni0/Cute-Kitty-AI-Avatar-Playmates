// =============================================================
// Site Configuration
// =============================================================

export const siteConfig = {
  name: 'Cute Kitty – AI Avatar Playmates',
  description:
    'Premium AI companion platform with real-time video conversations, natural voice interactions, and personality-driven characters.',
  url: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  ogImage: '/assets/brand/og-image.png',
  creator: 'Cute Kitty AI',
  keywords: [
    'AI companion',
    'AI avatar',
    'virtual companion',
    'AI conversation',
    'real-time AI',
  ] as string[],
} as const;

export const navigationLinks = {
  public: [
    { label: 'Home', href: '/' },
    { label: 'Characters', href: '/#characters' },
    { label: 'How It Works', href: '/#how-it-works' },
    { label: 'Features', href: '/#features' },
    { label: 'Pricing', href: '/#pricing' },
    { label: 'FAQ', href: '/#faq' },
  ],
  dashboard: [
    { label: 'Overview', href: '/dashboard' },
    { label: 'Characters', href: '/dashboard/characters' },
    { label: 'Favorites', href: '/dashboard/favorites' },
    { label: 'Conversations', href: '/dashboard/conversations' },
    { label: 'Personalization', href: '/dashboard/personalization' },
    { label: 'Profile', href: '/dashboard/profile' },
    { label: 'Notifications', href: '/dashboard/notifications' },
    { label: 'Privacy', href: '/dashboard/privacy' },
    { label: 'Subscription', href: '/dashboard/subscription' },
  ],
  admin: [
    { label: 'Dashboard', href: '/admin' },
    { label: 'Characters', href: '/admin/characters' },
    { label: 'Users', href: '/admin/users' },
    { label: 'Subscriptions', href: '/admin/subscriptions' },
  ],
} as const;
