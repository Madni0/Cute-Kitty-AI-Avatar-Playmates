import type { Metadata } from 'next';
import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Subscription Management',
};

/* ------------------------------------------------------------------ */
/*  SVG Icons                                                          */
/* ------------------------------------------------------------------ */

function CreditCardIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="4" width="22" height="16" rx="2" />
      <line x1="1" y1="10" x2="23" y2="10" />
    </svg>
  );
}

function ChartIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v18h18" />
      <path d="M18 17V9" />
      <path d="M13 17V5" />
      <path d="M8 17v-3" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Plan Data                                                          */
/* ------------------------------------------------------------------ */

interface PlanInfo {
  name: string;
  price: string;
  period: string;
  features: string[];
  accentColor: string;
  badgeVariant: 'secondary' | 'default' | 'premium';
}

const plans: PlanInfo[] = [
  {
    name: 'Free',
    price: '$0',
    period: '/month',
    features: [
      '3 character interactions',
      'Basic text chat',
      'Standard response time',
      'Community access',
    ],
    accentColor: 'from-gray-500 to-gray-400',
    badgeVariant: 'secondary',
  },
  {
    name: 'Premium',
    price: '$14.99',
    period: '/month',
    features: [
      'Unlimited character interactions',
      'Voice conversations',
      'Priority response time',
      'Character customization',
      'Chat history export',
    ],
    accentColor: 'from-accent-purple to-accent-pink',
    badgeVariant: 'default',
  },
  {
    name: 'Ultimate',
    price: '$29.99',
    period: '/month',
    features: [
      'Everything in Premium',
      'Video avatar calls',
      'Custom character creation',
      'API access',
      'Priority support',
      'Early feature access',
    ],
    accentColor: 'from-amber-500 to-orange-500',
    badgeVariant: 'premium',
  },
];

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function AdminSubscriptionsPage() {
  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-3xl font-bold text-text-primary">
          Subscription Management
        </h1>
        <p className="mt-1 text-text-muted">
          Manage subscription plans, pricing, and payment configurations.
        </p>
      </div>

      {/* Plans Overview */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-text-primary">Plans Overview</h2>
          <Badge variant="warning">Configuration Coming Soon</Badge>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {plans.map((plan) => (
            <Card key={plan.name} className="relative overflow-hidden">
              {/* Top accent stripe */}
              <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${plan.accentColor}`} />
              <CardHeader className="pt-8">
                <div className="flex items-center justify-between">
                  <CardTitle>{plan.name}</CardTitle>
                  <Badge variant={plan.badgeVariant}>{plan.name}</Badge>
                </div>
                <div className="mt-3">
                  <span className="text-3xl font-bold text-text-primary">{plan.price}</span>
                  <span className="text-sm text-text-muted">{plan.period}</span>
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                <ul className="space-y-2.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-sm text-text-secondary">
                      <CheckIcon className="mt-0.5 shrink-0 text-success" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 rounded-xl border border-border-subtle bg-surface-hover/50 px-4 py-3 text-center">
                  <p className="text-xs text-text-muted">Plan editing coming soon</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Payment Monitoring */}
      <section>
        <div className="mb-4 flex items-center gap-2">
          <CreditCardIcon className="text-text-muted" />
          <h2 className="text-lg font-semibold text-text-primary">Payment Monitoring</h2>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-hover">
              <CreditCardIcon className="text-text-muted" />
            </div>
            <h3 className="mb-1 text-sm font-semibold text-text-primary">No payment data available</h3>
            <p className="max-w-sm text-sm text-text-muted">
              Payment tracking will be available once the payment system is integrated.
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Revenue Analytics */}
      <section>
        <div className="mb-4 flex items-center gap-2">
          <ChartIcon className="text-text-muted" />
          <h2 className="text-lg font-semibold text-text-primary">Revenue Analytics</h2>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-hover">
              <ChartIcon className="text-text-muted" />
            </div>
            {/* Chart placeholder bars */}
            <div className="mb-5 flex items-end justify-center gap-2">
              {[24, 40, 32, 56, 48, 64, 44, 52, 36, 60, 48, 42].map((h, i) => (
                <div
                  key={i}
                  className="w-4 rounded-t bg-surface-hover"
                  style={{ height: `${h}px` }}
                />
              ))}
            </div>
            <h3 className="mb-1 text-sm font-semibold text-text-primary">Revenue analytics coming soon</h3>
            <p className="max-w-sm text-sm text-text-muted">
              Revenue charts, subscription trends, and financial insights will appear here once payments are active.
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
