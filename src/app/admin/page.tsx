import type { Metadata } from 'next';
import Link from 'next/link';
import { OFFICIAL_CHARACTERS } from '@/config/characters';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui';
import { Badge } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Admin Dashboard',
};

/* ------------------------------------------------------------------ */
/*  SVG Icons                                                          */
/* ------------------------------------------------------------------ */

function UsersIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function CharacterIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="5" />
      <path d="M20 21a8 8 0 0 0-16 0" />
    </svg>
  );
}

function ChatIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function CurrencyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="1" x2="12" y2="23" />
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  );
}

function ArrowRightIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14" />
      <path d="M12 5l7 7-7 7" />
    </svg>
  );
}

function GearIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a4 4 0 0 1 4 4v1a1 1 0 0 0 1 1h1a4 4 0 0 1 0 8h-1a1 1 0 0 0-1 1v1a4 4 0 0 1-8 0v-1a1 1 0 0 0-1-1H6a4 4 0 0 1 0-8h1a1 1 0 0 0 1-1V6a4 4 0 0 1 4-4z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function ActivityIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Stat Cards                                                         */
/* ------------------------------------------------------------------ */

interface StatCardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  accentColor: string;
  iconBgColor: string;
}

function StatCard({ label, value, icon, accentColor, iconBgColor }: StatCardProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-6">
      {/* Gradient accent stripe */}
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accentColor}`} />
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-text-muted">
            {label}
          </p>
          <p className="mt-1 text-3xl font-bold text-text-primary">
            {value}
          </p>
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${iconBgColor}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Quick Action Cards                                                 */
/* ------------------------------------------------------------------ */

interface QuickActionProps {
  title: string;
  description: string;
  href?: string;
  disabled?: boolean;
  icon: React.ReactNode;
}

function QuickAction({ title, description, href, disabled, icon }: QuickActionProps) {
  const content = (
    <div
      className={`group relative flex items-start gap-4 rounded-2xl border border-border-subtle bg-surface p-5 transition-all duration-200 ${
        disabled
          ? 'cursor-not-allowed opacity-60'
          : 'hover:border-accent-purple/30 hover:bg-surface-hover hover:shadow-lg hover:shadow-accent-purple/5'
      }`}
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-purple/10 text-accent-purple-light">
        {icon}
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
          {disabled && <Badge variant="secondary">Coming Soon</Badge>}
        </div>
        <p className="mt-0.5 text-xs text-text-muted">{description}</p>
      </div>
      {!disabled && (
        <ArrowRightIcon className="mt-1 shrink-0 text-text-muted transition-transform group-hover:translate-x-1 group-hover:text-accent-purple-light" />
      )}
    </div>
  );

  if (disabled || !href) return content;

  return <Link href={href}>{content}</Link>;
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function AdminDashboardPage() {
  const characterCount = OFFICIAL_CHARACTERS.length;

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-3xl font-bold text-text-primary">
          Admin Dashboard
        </h1>
        <p className="mt-1 text-text-muted">
          Platform overview and management tools.
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Users"
          value="—"
          icon={<UsersIcon className="text-blue-400" />}
          accentColor="from-blue-500 to-cyan-500"
          iconBgColor="bg-blue-500/10"
        />
        <StatCard
          label="Characters"
          value={String(characterCount)}
          icon={<CharacterIcon className="text-accent-purple-light" />}
          accentColor="from-accent-purple to-accent-pink"
          iconBgColor="bg-accent-purple/10"
        />
        <StatCard
          label="Conversations"
          value="—"
          icon={<ChatIcon className="text-emerald-400" />}
          accentColor="from-emerald-500 to-teal-500"
          iconBgColor="bg-emerald-500/10"
        />
        <StatCard
          label="Revenue"
          value="—"
          icon={<CurrencyIcon className="text-amber-400" />}
          accentColor="from-amber-500 to-orange-500"
          iconBgColor="bg-amber-500/10"
        />
      </div>

      {/* Recent Activity */}
      <section>
        <div className="mb-4 flex items-center gap-2">
          <ActivityIcon className="text-text-muted" />
          <h2 className="text-lg font-semibold text-text-primary">Recent Activity</h2>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-hover">
              <ActivityIcon className="text-text-muted" />
            </div>
            <h3 className="mb-1 text-sm font-semibold text-text-primary">No activity recorded yet</h3>
            <p className="max-w-sm text-sm text-text-muted">
              Activity will appear here once users begin interacting with the platform.
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Quick Actions */}
      <section>
        <div className="mb-4 flex items-center gap-2">
          <GearIcon className="text-text-muted" />
          <h2 className="text-lg font-semibold text-text-primary">Quick Actions</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <QuickAction
            title="Manage Characters"
            description="View and configure AI character profiles"
            href="/admin/characters"
            icon={<CharacterIcon className="h-5 w-5" />}
          />
          <QuickAction
            title="Manage Users"
            description="View platform users and account details"
            href="/admin/users"
            icon={<UsersIcon className="h-5 w-5" />}
          />
          <QuickAction
            title="Subscription Plans"
            description="Configure plans and pricing"
            href="/admin/subscriptions"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <rect x="1" y="4" width="22" height="16" rx="2" />
                <line x1="1" y1="10" x2="23" y2="10" />
              </svg>
            }
          />
          <QuickAction
            title="AI Configuration"
            description="Configure AI models and behavior"
            disabled
            icon={<GearIcon className="h-5 w-5" />}
          />
        </div>
      </section>
    </div>
  );
}
