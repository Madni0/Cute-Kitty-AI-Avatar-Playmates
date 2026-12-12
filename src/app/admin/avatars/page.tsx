'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface ProviderStatus {
  id: string;
  label: string;
  implemented: boolean;
  configured: boolean;
  requiredEnv: string[];
  supportsServerTermination: boolean;
  supportsStatusQuery: boolean;
}
interface CharacterRow {
  slug: string;
  displayName: string;
  provider: string;
  avatarId: string;
  active: boolean;
  referenceImageUrl: string;
  personalityConfigured: boolean;
  voice: { verified: boolean; provider: string; status: string };
  providerImplemented: boolean;
  providerConfigured: boolean;
  ready: boolean;
  lastTest: { ok: boolean; code: string | null; message: string | null; at: string } | null;
}
interface Plan {
  planKey: string;
  label: string;
  kind: string;
  allowanceMinutes: number;
  approved: boolean;
  active: boolean;
}
interface EventRow {
  id: string;
  provider: string;
  kind: string;
  ok: boolean;
  code: string | null;
  message: string | null;
  createdAt: string;
}
interface UsageRow {
  slug: string;
  sessions: number;
  billedSeconds: number;
  estimatedCostUsd: number | null;
}
interface Payload {
  providers: ProviderStatus[];
  characters: CharacterRow[];
  usage: { monthStart: string; activeSessions: number; perCharacter: UsageRow[] };
  plans: Plan[];
  events: EventRow[];
  costRateConfigured: boolean;
}

export default function AdminAvatarsPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { provider: string; avatarId: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/avatars');
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `HTTP ${res.status}`);
      setData(json.data as Payload);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Failed to load');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function call(key: string, url: string, method: string, body: unknown, okText: string) {
    setBusy(key);
    setNotice(null);
    try {
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `HTTP ${res.status}`);
      setNotice({ kind: json.data?.ok === false ? 'err' : 'ok', text: json.data?.message ?? okText });
      await load();
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof Error ? e.message : 'Request failed' });
    } finally {
      setBusy(null);
    }
  }

  if (loadError) {
    return <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">⚠ {loadError}</div>;
  }
  if (!data) return <div className="h-64 animate-pulse rounded-2xl border border-border-subtle bg-surface" />;

  const usageBySlug = new Map(data.usage.perCharacter.map((u) => [u.slug, u]));
  const anyUnapproved = data.plans.some((p) => !p.approved);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-text-primary">Live Avatar Management</h1>
        <p className="mt-1 text-sm text-text-muted">
          Provider credentials live in server environment variables and are never shown here. Active sessions now:{' '}
          <strong>{data.usage.activeSessions}</strong>.
        </p>
      </div>

      {notice && (
        <div role="status" className={`rounded-xl border p-3 text-sm ${notice.kind === 'ok' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-rose-500/30 bg-rose-500/10 text-rose-300'}`}>
          {notice.text}
        </div>
      )}

      {/* Providers */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-text-primary">Providers</h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {data.providers.map((p) => (
            <div key={p.id} className="rounded-xl border border-border-subtle bg-surface p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-text-primary">{p.label}</span>
                <Badge variant={p.configured ? 'success' : 'warning'}>
                  {!p.implemented ? 'Not implemented' : p.configured ? 'Credentials set' : 'Missing credentials'}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-text-muted">
                Env: {p.requiredEnv.map((e) => <code key={e} className="mr-1 rounded bg-surface-hover px-1">{e}</code>)}
              </p>
              {!p.implemented && <p className="mt-2 text-xs text-amber-300">No verified integration exists for this provider yet.</p>}
              {p.implemented && !p.configured && <p className="mt-2 text-xs text-amber-300">Set the variable above on the server and restart. Live sessions are refused until then.</p>}
              {p.implemented && (
                <p className="mt-2 text-[11px] text-text-muted">
                  Server terminate: {p.supportsServerTermination ? 'yes' : 'no (session ends via token limits + our server clock)'}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Characters */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-text-primary">Characters</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.characters.map((c) => {
            const d = drafts[c.slug] ?? { provider: c.provider, avatarId: c.avatarId };
            const dirty = d.provider !== c.provider || d.avatarId !== c.avatarId;
            const usage = usageBySlug.get(c.slug);
            return (
              <div key={c.slug} className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
                <div className="flex items-center gap-3">
                  <div className="relative h-14 w-14 overflow-hidden rounded-xl border border-border-subtle">
                    <Image src={c.referenceImageUrl} alt="" fill sizes="56px" className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-text-primary">{c.displayName}</p>
                    <code className="text-xs text-text-muted">{c.slug}</code>
                  </div>
                  <Badge variant={c.ready ? 'success' : c.active ? 'warning' : 'secondary'}>
                    {c.ready ? 'Ready' : c.active ? 'Active, blocked' : 'Inactive'}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <Badge variant={c.personalityConfigured ? 'success' : 'warning'}>Personality {c.personalityConfigured ? 'configured' : 'missing'}</Badge>
                  <Badge variant={c.voice.verified ? 'success' : 'warning'}>Voice ID {c.voice.verified ? 'set' : 'unverified (empty)'}</Badge>
                  <Badge variant={c.avatarId ? 'success' : 'warning'}>Avatar ID {c.avatarId ? 'registered' : 'empty'}</Badge>
                </div>

                <label className="text-xs text-text-muted">
                  Provider
                  <select
                    value={d.provider}
                    onChange={(e) => setDrafts({ ...drafts, [c.slug]: { ...d, provider: e.target.value } })}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-text-primary"
                  >
                    {data.providers.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}{p.implemented ? '' : ' (not implemented)'}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-text-muted">
                  Provider avatar / face ID
                  <input
                    value={d.avatarId}
                    onChange={(e) => setDrafts({ ...drafts, [c.slug]: { ...d, avatarId: e.target.value } })}
                    placeholder="Empty until registered with the provider"
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-text-primary"
                  />
                </label>

                {!c.providerConfigured && (
                  <p className="text-xs text-amber-300">
                    {c.providerImplemented ? 'Provider API credentials are missing on the server.' : 'This provider has no verified integration.'}
                  </p>
                )}

                {c.lastTest && (
                  <p className={`text-xs ${c.lastTest.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                    Last test {new Date(c.lastTest.at).toLocaleString()}: {c.lastTest.ok ? 'token issued' : 'failed'} — {c.lastTest.message}
                  </p>
                )}

                {usage && (
                  <p className="text-xs text-text-muted">
                    This month: {usage.sessions} sessions, {Math.round(usage.billedSeconds / 60)} min
                    {usage.estimatedCostUsd !== null && ` — est. $${usage.estimatedCostUsd.toFixed(2)}`}
                  </p>
                )}

                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!dirty || busy === `save-${c.slug}`}
                    onClick={() => call(`save-${c.slug}`, `/api/admin/avatars/${c.slug}`, 'PATCH', { provider: d.provider, avatarId: d.avatarId.trim() }, 'Saved')}
                  >
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy === `test-${c.slug}`}
                    onClick={() => call(`test-${c.slug}`, '/api/admin/avatars/test', 'POST', { slug: c.slug }, 'Test finished')}
                  >
                    {busy === `test-${c.slug}` ? 'Testing…' : 'Test connection'}
                  </Button>
                  <Button
                    size="sm"
                    variant={c.active ? 'ghost' : 'primary'}
                    disabled={(!c.active && !c.avatarId) || busy === `act-${c.slug}`}
                    title={!c.active && !c.avatarId ? 'Register an avatar ID first' : undefined}
                    onClick={() => call(`act-${c.slug}`, `/api/admin/avatars/${c.slug}`, 'PATCH', { active: !c.active }, c.active ? 'Deactivated' : 'Activated')}
                  >
                    {c.active ? 'Deactivate' : 'Activate'}
                  </Button>
                  {c.ready && (
                    <Link href={`/avatar/${c.slug}`} target="_blank" className="text-xs text-accent-purple-light underline">Open live page</Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-text-muted">
          “Test connection” only checks that the provider accepts the key and avatar ID and issues a session token. It does not prove live video works.
        </p>
      </section>

      {/* Plans */}
      <section>
        <h2 className="mb-1 text-lg font-semibold text-text-primary">Video allowances</h2>
        <p className="mb-3 text-xs text-amber-300">
          {anyUnapproved
            ? 'These are PROPOSED values, not approved commercial plans. Unapproved plans grant no video time to users. No prices are stored.'
            : 'All listed plans are approved.'}
        </p>
        <div className="overflow-x-auto rounded-xl border border-border-subtle">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-hover/50 text-xs uppercase text-text-muted">
              <tr><th className="p-3">Plan</th><th className="p-3">Type</th><th className="p-3">Minutes</th><th className="p-3">Approved</th><th className="p-3">Active</th></tr>
            </thead>
            <tbody>
              {data.plans.map((p) => (
                <tr key={p.planKey} className="border-t border-border-subtle">
                  <td className="p-3 text-text-primary">{p.label}</td>
                  <td className="p-3 text-text-muted">{p.kind === 'trial_once' ? 'One-time trial' : 'Monthly'}</td>
                  <td className="p-3">
                    <input
                      type="number"
                      min={1}
                      defaultValue={p.allowanceMinutes}
                      className="w-24 rounded border border-border bg-surface px-2 py-1"
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isInteger(v) && v > 0 && v !== p.allowanceMinutes) {
                          void call(`plan-${p.planKey}`, '/api/admin/avatars/plans', 'PUT', { planKey: p.planKey, allowanceMinutes: v }, 'Plan updated');
                        }
                      }}
                    />
                  </td>
                  <td className="p-3">
                    <input type="checkbox" checked={p.approved} onChange={(e) => call(`plan-${p.planKey}`, '/api/admin/avatars/plans', 'PUT', { planKey: p.planKey, approved: e.target.checked, ...(e.target.checked ? {} : { active: false }) }, 'Plan updated')} />
                  </td>
                  <td className="p-3">
                    <input type="checkbox" checked={p.active} disabled={!p.approved} onChange={(e) => call(`plan-${p.planKey}`, '/api/admin/avatars/plans', 'PUT', { planKey: p.planKey, active: e.target.checked }, 'Plan updated')} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-text-muted">
          Users are linked to a plan through <code>subscriptions.plan_key</code>. Nothing assigns that automatically yet; it is set when billing is built.
          {!data.costRateConfigured && ' Estimated cost is hidden: set AVATAR_COST_PER_MINUTE_USD from your own provider contract to enable it.'}
        </p>
      </section>

      {/* Events */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-text-primary">Provider events (latest 50)</h2>
        {data.events.length === 0 ? (
          <p className="text-sm text-text-muted">No provider events recorded.</p>
        ) : (
          <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle text-xs">
            {data.events.map((e) => (
              <li key={e.id} className="flex flex-wrap gap-x-3 p-3">
                <span className={e.ok ? 'text-emerald-300' : 'text-rose-300'}>{e.ok ? 'OK' : 'FAIL'}</span>
                <span className="text-text-muted">{new Date(e.createdAt).toLocaleString()}</span>
                <span>{e.provider}</span>
                <span className="text-text-muted">{e.kind}</span>
                {e.code && <code>{e.code}</code>}
                <span className="basis-full text-text-muted">{e.message}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
