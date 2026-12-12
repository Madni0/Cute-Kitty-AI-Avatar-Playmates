'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client-api';
import { FlashMessage, PageHeader, Panel, StatusPill, Switch, errMsg, type Flash } from '@/components/dashboard/kit';

interface Cat { id: string; label: string; description: string; mandatory: boolean; sentByApp: boolean }
interface Payload { preferences: Record<string, boolean>; categories: Cat[]; emailConfigured: boolean }

export default function NotificationsPage() {
  const [d, setD] = useState<Payload | null>(null);
  const [flash, setFlash] = useState<Flash>(null);

  const load = useCallback(async () => {
    try {
      setD((await api<Payload>('/api/user/notifications')).data);
    } catch (e) {
      setFlash({ ok: false, text: errMsg(e, 'Could not load notification settings.') });
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (id: string, v: boolean) => {
    try {
      const r = await api<Payload>('/api/user/notifications', { method: 'PATCH', json: { [id]: v } });
      setD(r.data);
      setFlash({ ok: true, text: 'Preference saved.' });
    } catch (e) {
      setFlash({ ok: false, text: errMsg(e) });
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Notifications" subtitle="Choose which emails you receive." />
      {d && (
        <div data-testid="email-status" className={`rounded-xl border px-4 py-3 text-sm ${d.emailConfigured ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200' : 'border-amber-500/40 bg-amber-500/10 text-amber-200'}`}>
          {d.emailConfigured
            ? 'Email delivery is configured on this server. Delivery to your inbox is not guaranteed by this page.'
            : 'Email delivery is not configured on this server, so no emails are being sent right now. Your choices are saved for when it is.'}
        </div>
      )}
      <FlashMessage flash={flash} testId="notif-flash" />
      <Panel title="Email notifications">
        {!d ? (
          <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>
        ) : (
          <div className="divide-y divide-[var(--color-border-subtle)]">
            {d.categories.map((c) => (
              <Switch
                key={c.id}
                label={c.label}
                description={`${c.description}${c.mandatory ? ' Always sent when email is configured; cannot be turned off.' : c.sentByApp ? '' : ' Nothing in the app sends these yet.'}`}
                badge={c.mandatory ? 'Required' : undefined}
                checked={d.preferences[c.id]}
                disabled={c.mandatory}
                onChange={(v) => toggle(c.id, v)}
              />
            ))}
          </div>
        )}
        <div className="mt-3"><StatusPill tone="muted">Preferences are respected by the sending gate; optional categories have no senders yet</StatusPill></div>
      </Panel>
    </div>
  );
}
