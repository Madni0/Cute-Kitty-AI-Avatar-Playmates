'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/Badge';

interface PerProvider {
  provider: string;
  providerLabel: string;
  providerImplemented: boolean;
  supportedByProvider: boolean;
  reason?: string;
  disabledByAdmin: boolean;
  effective: boolean;
}
interface ActionRow {
  id: string;
  name: string;
  description: string;
  category: string;
  kind: string;
  requiredCapability: string | null;
  params: { name: string; type: string; required: boolean; description: string }[];
  globallyEnabled: boolean;
  perProvider: PerProvider[];
  usage30d: Record<string, number>;
  usageTotal30d: number;
}
interface Capability {
  supported: boolean;
  evidence: string;
  note: string;
}
interface Overview {
  actions: ActionRow[];
  providers: { id: string; label: string; implemented: boolean; capabilities: Record<string, Capability> }[];
  errors: { id: string; actionId: string; status: string; provider: string; message: string | null; error: string | null; createdAt: string }[];
}

const KIND_LABEL: Record<string, string> = {
  physical: 'Needs avatar capability',
  session_control: 'Session control (needs capability)',
  conversational: 'Conversational (always possible)',
};

export default function AdminAvatarActionsPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/avatar-actions');
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `HTTP ${res.status}`);
      setData(json.data as Overview);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Failed to load');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(actionId: string, provider: string, enabled: boolean) {
    const key = `${actionId}|${provider}`;
    setBusy(key);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/avatar-actions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionId, provider, enabled }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `HTTP ${res.status}`);
      setNotice({ ok: true, text: `${actionId} ${enabled ? 'enabled' : 'disabled'} for ${provider === '*' ? 'all providers' : provider}.` });
      await load();
    } catch (e) {
      setNotice({ ok: false, text: e instanceof Error ? e.message : 'Update failed' });
    } finally {
      setBusy(null);
    }
  }

  if (loadError) return <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">⚠ {loadError}</div>;
  if (!data) return <div className="h-64 animate-pulse rounded-2xl border border-border-subtle bg-surface" />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-text-primary">Avatar Actions</h1>
        <p className="mt-1 text-sm text-text-muted">
          Everything a user can trigger by voice or from the interface. Switches here can only <strong>turn actions off</strong>.
          They can never make a provider do something it does not support; that comes only from the provider&apos;s declared capabilities below.
        </p>
      </div>

      {notice && (
        <div role="status" className={`rounded-xl border p-3 text-sm ${notice.ok ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-rose-500/30 bg-rose-500/10 text-rose-300'}`}>
          {notice.text}
        </div>
      )}

      {/* Provider capabilities */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-text-primary">Provider capabilities</h2>
        <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-4">
          {data.providers.map((p) => (
            <div key={p.id} className="rounded-xl border border-border-subtle bg-surface p-4 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold text-text-primary">{p.label}</span>
                <Badge variant={p.implemented ? 'secondary' : 'warning'}>{p.implemented ? 'Implemented' : 'Not implemented'}</Badge>
              </div>
              <ul className="space-y-1.5">
                {Object.entries(p.capabilities).map(([k, c]) => (
                  <li key={k} title={c.note}>
                    <span className={c.supported ? 'text-emerald-300' : 'text-text-muted'}>{c.supported ? '✓' : '✗'}</span>{' '}
                    <span className="text-text-primary">{k.replace(/_/g, ' ')}</span>
                    <span className="ml-1 text-[10px] text-text-muted">({c.evidence.replace(/_/g, ' ')})</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[10px] text-text-muted">
                &ldquo;sdk typings&rdquo; = present in the installed SDK&apos;s type definitions, <em>not</em> verified against a live service.
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Actions */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-text-primary">Registered actions ({data.actions.length})</h2>
        <div className="overflow-x-auto rounded-xl border border-border-subtle">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-hover/50 text-xs uppercase text-text-muted">
              <tr>
                <th className="p-3">Action</th>
                <th className="p-3">Type</th>
                <th className="p-3">On / off (all providers)</th>
                {data.providers.map((p) => (
                  <th key={p.id} className="p-3">{p.label}</th>
                ))}
                <th className="p-3">Use (30d)</th>
              </tr>
            </thead>
            <tbody>
              {data.actions.map((a) => (
                <Fragment key={a.id}>
                  <tr className="border-t border-border-subtle align-top">
                    <td className="p-3">
                      <button type="button" onClick={() => setOpen(open === a.id ? null : a.id)} className="text-left" aria-expanded={open === a.id}>
                        <span className="font-medium text-text-primary">{a.name}</span>
                        <code className="ml-2 text-[11px] text-text-muted">{a.id}</code>
                      </button>
                    </td>
                    <td className="p-3 text-xs text-text-muted">
                      {KIND_LABEL[a.kind] ?? a.kind}
                      {a.requiredCapability && <div className="text-[10px]">needs: {a.requiredCapability.replace(/_/g, ' ')}</div>}
                    </td>
                    <td className="p-3">
                      <label className="inline-flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={a.globallyEnabled}
                          disabled={busy === `${a.id}|*`}
                          onChange={(e) => void toggle(a.id, '*', e.target.checked)}
                        />
                        {a.globallyEnabled ? 'On' : 'Off'}
                      </label>
                    </td>
                    {a.perProvider.map((p) => (
                      <td key={p.provider} className="p-3 text-xs">
                        {!p.supportedByProvider ? (
                          <span className="text-text-muted" title={p.reason}>Not supported</span>
                        ) : (
                          <label className="inline-flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={!p.disabledByAdmin}
                              disabled={busy === `${a.id}|${p.provider}`}
                              onChange={(e) => void toggle(a.id, p.provider, e.target.checked)}
                            />
                            <span className={p.effective ? 'text-emerald-300' : 'text-amber-300'}>{p.effective ? 'Active' : 'Off'}</span>
                          </label>
                        )}
                      </td>
                    ))}
                    <td className="p-3 text-xs text-text-muted">
                      {a.usageTotal30d === 0 ? '—' : (
                        <>
                          <strong className="text-text-primary">{a.usageTotal30d}</strong>
                          <div className="text-[10px]">{Object.entries(a.usage30d).map(([s, n]) => `${s.replace(/_/g, ' ')}: ${n}`).join(', ')}</div>
                        </>
                      )}
                    </td>
                  </tr>
                  {open === a.id && (
                    <tr className="bg-surface-hover/30 text-xs">
                      <td colSpan={4 + data.providers.length} className="p-3">
                        <p className="text-text-secondary">{a.description}</p>
                        <p className="mt-2 text-text-muted">
                          Parameters:{' '}
                          {a.params.length === 0
                            ? 'none'
                            : a.params.map((p) => `${p.name} (${p.type}${p.required ? ', required' : ', optional'})`).join('; ')}
                        </p>
                        <ul className="mt-2 space-y-0.5 text-text-muted">
                          {a.perProvider.filter((p) => !p.supportedByProvider).map((p) => (
                            <li key={p.provider}>{p.providerLabel}: {p.reason}</li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Errors */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-text-primary">Action errors (latest 50, 30 days)</h2>
        {data.errors.length === 0 ? (
          <p className="text-sm text-text-muted">No failed, invalid or safety-refused actions recorded.</p>
        ) : (
          <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle text-xs">
            {data.errors.map((e) => (
              <li key={e.id} className="flex flex-wrap gap-x-3 p-3">
                <span className="text-rose-300">{e.status.replace(/_/g, ' ')}</span>
                <code>{e.actionId}</code>
                <span className="text-text-muted">{e.provider}</span>
                <span className="text-text-muted">{new Date(e.createdAt).toLocaleString()}</span>
                <span className="basis-full text-text-muted">{e.error ?? e.message}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
