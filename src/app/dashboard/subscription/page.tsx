'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/client-api';
import { FlashMessage, PageHeader, Panel, StatusPill, errMsg, type Flash } from '@/components/dashboard/kit';

interface Data {
  subscription: { tier: string; status: string; planKey: string | null; periodStart: string | null; renewsOrEndsAt: string | null; cancelAtPeriodEnd: boolean; paidSubscriptionOnRecord: boolean } | null;
  allowance: { allowed: boolean; basis: string; planLabel: string | null; allowanceMinutes: number; usedMinutes: number; remainingMinutes: number; code: string | null; reason: string | null };
  plans: { planKey: string; label: string; kind: string; allowanceMinutes: number; status: 'available' | 'pending_configuration' }[];
  billing: { connected: boolean; note: string };
}

const fmt = (m: number) => (m >= 120 ? `${(m / 60).toFixed(1)} h` : `${m} min`);

export default function SubscriptionPage() {
  const [d, setD] = useState<Data | null>(null);
  const [flash, setFlash] = useState<Flash>(null);
  useEffect(() => {
    api<Data>('/api/user/subscription').then((r) => setD(r.data)).catch((e) => setFlash({ ok: false, text: errMsg(e, 'Could not load subscription details.') }));
  }, []);

  const a = d?.allowance;
  const pct = a && a.allowanceMinutes > 0 ? Math.min(100, Math.round((a.usedMinutes / a.allowanceMinutes) * 100)) : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Subscription & usage" subtitle="Your plan and live video allowance." />
      <FlashMessage flash={flash} testId="sub-flash" />
      {!d && !flash && <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>}
      {d && (
        <>
          <Panel title="Current subscription">
            {d.subscription ? (
              <dl className="grid gap-4 text-sm sm:grid-cols-2" data-testid="subscription-info">
                <div><dt className="text-xs text-[var(--color-text-muted)]">Tier</dt><dd className="text-[var(--color-text-primary)]">{d.subscription.tier}</dd></div>
                <div><dt className="text-xs text-[var(--color-text-muted)]">Status</dt><dd><StatusPill tone={d.subscription.status === 'ACTIVE' ? 'ok' : 'warn'}>{d.subscription.status}</StatusPill></dd></div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Renewal</dt>
                  <dd className="text-[var(--color-text-primary)]">
                    {d.subscription.renewsOrEndsAt
                      ? `${d.subscription.cancelAtPeriodEnd ? 'Ends' : 'Renews'} ${new Date(d.subscription.renewsOrEndsAt).toLocaleDateString(undefined, { dateStyle: 'long' })}`
                      : 'No renewal date (no paid subscription on record)'}
                  </dd>
                </div>
                <div><dt className="text-xs text-[var(--color-text-muted)]">Assigned plan</dt><dd className="text-[var(--color-text-primary)]">{d.subscription.planKey ?? 'None'}</dd></div>
              </dl>
            ) : (
              <p className="text-sm text-[var(--color-text-muted)]">No subscription record for this account.</p>
            )}
            <p className="mt-4 rounded-xl bg-[var(--color-surface-hover)] px-3 py-2 text-xs text-[var(--color-text-muted)]" data-testid="billing-note">{d.billing.note}</p>
          </Panel>

          <Panel title="Live video allowance" description="Measured by the server from your video sessions.">
            {a && (
              <div data-testid="allowance" className="space-y-3">
                {a.basis === 'none' ? (
                  <p className="text-sm text-amber-200">Pending configuration: {a.reason ?? 'no video plan has been approved and activated yet.'}</p>
                ) : (
                  <>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--color-surface-hover)]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Allowance used">
                      <div className="h-full bg-gradient-to-r from-accent-purple to-accent-pink" style={{ width: `${pct}%` }} />
                    </div>
                    <dl className="grid grid-cols-3 gap-3 text-sm">
                      <div><dt className="text-xs text-[var(--color-text-muted)]">Allowance</dt><dd className="text-[var(--color-text-primary)]">{a.basis === 'admin' ? 'Admin testing' : fmt(a.allowanceMinutes)}</dd></div>
                      <div><dt className="text-xs text-[var(--color-text-muted)]">Used</dt><dd className="text-[var(--color-text-primary)]">{a.usedMinutes} min</dd></div>
                      <div><dt className="text-xs text-[var(--color-text-muted)]">Remaining</dt><dd className="text-[var(--color-text-primary)]">{a.remainingMinutes} min</dd></div>
                    </dl>
                    <p className="text-xs text-[var(--color-text-muted)]">{a.planLabel ? `Basis: ${a.planLabel}.` : a.basis === 'admin' ? 'Administrator accounts can test without a plan.' : ''} {a.code === 'ALLOWANCE_EXHAUSTED' ? 'Your allowance is used up.' : ''}</p>
                  </>
                )}
              </div>
            )}
          </Panel>

          <Panel title="Video plan packages" description="Package definitions held by the site. No prices are configured.">
            <ul className="divide-y divide-[var(--color-border-subtle)]" data-testid="plans-list">
              {d.plans.map((p) => (
                <li key={p.planKey} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="text-[var(--color-text-primary)]">{p.label} <span className="text-xs text-[var(--color-text-muted)]">({p.kind === 'trial_once' ? 'one-time' : 'monthly'})</span></span>
                  <StatusPill tone={p.status === 'available' ? 'ok' : 'muted'}>{p.status === 'available' ? 'Available' : 'Pending configuration'}</StatusPill>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}
    </div>
  );
}
