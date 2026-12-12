'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { CharacterVoiceProfile } from '@/services/voice/types';

export default function AdminVoicesPage() {
  const [profiles, setProfiles] = useState<CharacterVoiceProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<CharacterVoiceProfile>>({});
  const [saving, setSaving] = useState(false);
  const [playingSlug, setPlayingSlug] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const audioPlayer = useState(() => (typeof Audio !== 'undefined' ? new Audio() : null))[0];

  useEffect(() => {
    fetchProfiles();
  }, []);

  const fetchProfiles = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/voices');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setProfiles(json.data);
      }
    } catch (err: any) {
      setErrorMessage('Failed to load voice profiles');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (profile: CharacterVoiceProfile) => {
    setSelectedSlug(profile.slug);
    setEditForm({ ...profile });
    setSaveSuccess(null);
    setErrorMessage(null);
  };

  const handleSave = async (slug: string) => {
    try {
      setSaving(true);
      setErrorMessage(null);
      const res = await fetch(`/api/admin/voices/${slug}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to update voice configuration');
      }

      setSaveSuccess(`Voice configuration updated for ${slug}`);
      setProfiles((prev) =>
        prev.map((p) => (p.slug === slug ? ({ ...p, ...editForm } as CharacterVoiceProfile) : p))
      );
      setSelectedSlug(null);
    } catch (err: any) {
      setErrorMessage(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewVoice = async (profile: CharacterVoiceProfile) => {
    try {
      setPlayingSlug(profile.slug);
      const sampleText = `Hello, I'm ${profile.characterName}. It is an absolute pleasure to speak with you today!`;

      const res = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sampleText,
          characterSlug: profile.slug,
          emotion: 'happy',
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Preview synthesis failed');
      }

      if (audioPlayer && json.data?.audioBase64) {
        audioPlayer.src = `data:${json.data.mimeType || 'audio/mpeg'};base64,${json.data.audioBase64}`;
        audioPlayer.onended = () => setPlayingSlug(null);
        audioPlayer.onerror = () => setPlayingSlug(null);
        await audioPlayer.play();
      } else {
        setPlayingSlug(null);
      }
    } catch (err: any) {
      alert(`Preview failed: ${err.message}`);
      setPlayingSlug(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary">Voice Engine Management</h1>
          <p className="mt-1 text-sm text-text-muted">
            Configure neural voice identities, speed, stability, and providers for all 12 characters.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="success">12 Characters Active</Badge>
          <Badge variant="secondary">ElevenLabs & OpenAI TTS</Badge>
        </div>
      </div>

      {saveSuccess && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
          ✓ {saveSuccess}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          ⚠ {errorMessage}
        </div>
      )}

      {/* ── Voice Profiles Grid ── */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-64 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {profiles.map((p) => {
            const isEditing = selectedSlug === p.slug;
            const isPlaying = playingSlug === p.slug;

            return (
              <div
                key={p.slug}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border-subtle bg-surface p-5 transition-all hover:border-border"
              >
                <div>
                  {/* Top Header Card */}
                  <div className="flex items-center gap-3.5">
                    <div className="relative h-12 w-12 overflow-hidden rounded-full border border-border-subtle">
                      <Image
                        src={`/assets/characters/${p.slug}/profile.jpg`}
                        alt={p.characterName}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-semibold text-text-primary">{p.characterName}</h3>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <Badge variant="secondary" className="text-[10px] uppercase">
                          {p.provider}
                        </Badge>
                        <span className="text-xs text-text-muted">{p.language}</span>
                      </div>
                    </div>
                  </div>

                  {/* Description & Voice ID */}
                  <p className="mt-3 text-xs leading-relaxed text-text-muted">{p.description}</p>

                  <div className="mt-3 rounded-lg bg-surface-hover/60 p-2.5 text-xs">
                    <div className="flex justify-between text-text-muted">
                      <span>Voice ID:</span>
                      <code className="text-text-primary">{p.voiceId}</code>
                    </div>
                    <div className="mt-1 flex justify-between text-text-muted">
                      <span>Rate (Speed):</span>
                      <span className="text-text-primary">{p.rate}x</span>
                    </div>
                    <div className="mt-1 flex justify-between text-text-muted">
                      <span>Stability:</span>
                      <span className="text-text-primary">{Math.round(p.stability * 100)}%</span>
                    </div>
                  </div>

                  {/* Inline Edit Form */}
                  {isEditing && (
                    <div className="mt-4 space-y-3 border-t border-border-subtle pt-3 text-xs">
                      <div>
                        <label className="block text-text-muted">Provider</label>
                        <select
                          value={editForm.provider || 'elevenlabs'}
                          onChange={(e) => setEditForm({ ...editForm, provider: e.target.value as any })}
                          className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-text-primary outline-none"
                        >
                          <option value="elevenlabs">ElevenLabs</option>
                          <option value="openai">OpenAI TTS</option>
                          <option value="cartesia">Cartesia Sonic</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-text-muted">Voice ID</label>
                        <input
                          type="text"
                          value={editForm.voiceId || ''}
                          onChange={(e) => setEditForm({ ...editForm, voiceId: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-text-primary outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-text-muted">Speed Rate ({editForm.rate}x)</label>
                          <input
                            type="range"
                            min="0.7"
                            max="1.3"
                            step="0.02"
                            value={editForm.rate ?? 1.0}
                            onChange={(e) => setEditForm({ ...editForm, rate: parseFloat(e.target.value) })}
                            className="mt-1 w-full accent-[var(--color-accent-purple)]"
                          />
                        </div>
                        <div>
                          <label className="block text-text-muted">Stability ({Math.round((editForm.stability ?? 0.75) * 100)}%)</label>
                          <input
                            type="range"
                            min="0.3"
                            max="1.0"
                            step="0.05"
                            value={editForm.stability ?? 0.75}
                            onChange={(e) => setEditForm({ ...editForm, stability: parseFloat(e.target.value) })}
                            className="mt-1 w-full accent-[var(--color-accent-purple)]"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="mt-5 flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handlePreviewVoice(p)}
                    disabled={isPlaying}
                    className="gap-1.5 text-xs text-text-secondary"
                  >
                    {isPlaying ? (
                      <span className="flex items-center gap-1 text-[var(--color-accent-pink)]">
                        <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[var(--color-accent-pink)]" />
                        Playing...
                      </span>
                    ) : (
                      <>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polygon points="5 3 19 12 5 21 5 3" />
                        </svg>
                        Test Voice
                      </>
                    )}
                  </Button>

                  {isEditing ? (
                    <div className="flex gap-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedSlug(null)}
                        className="text-xs"
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleSave(p.slug)}
                        disabled={saving}
                        className="text-xs"
                      >
                        {saving ? 'Saving...' : 'Save'}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleEdit(p)}
                      className="text-xs"
                    >
                      Configure
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
