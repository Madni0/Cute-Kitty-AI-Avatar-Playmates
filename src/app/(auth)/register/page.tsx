'use client';

import { useState, useMemo, type FormEvent } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Input, Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import { api, ClientApiError } from '@/lib/client-api';

type StrengthLevel = 'empty' | 'weak' | 'medium' | 'strong';

function getPasswordStrength(password: string): StrengthLevel {
  if (!password) return 'empty';
  if (password.length < 8) return 'weak';
  if (password.length < 12) return 'medium';
  return 'strong';
}

const strengthConfig: Record<Exclude<StrengthLevel, 'empty'>, { label: string; color: string; bars: number }> = {
  weak: { label: 'Weak', color: 'bg-error', bars: 1 },
  medium: { label: 'Medium', color: 'bg-warning', bars: 2 },
  strong: { label: 'Strong', color: 'bg-success', bars: 3 },
};

interface RegisterResult {
  userId?: string;
  emailSent: boolean;
  emailConfigured: boolean;
}

export default function RegisterPage() {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [restricted, setRestricted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RegisterResult | null>(null);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const validate = (): boolean => {
    const next: Record<string, string | undefined> = {};
    if (!displayName.trim()) next.displayName = 'Display name is required';
    if (!email.trim()) next.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address';
    if (!birthDate) next.birthDate = 'Date of birth is required';
    if (!password) next.password = 'Password is required';
    else if (password.length < 8) next.password = 'Password must be at least 8 characters';
    if (!confirmPassword) next.confirmPassword = 'Please confirm your password';
    else if (password !== confirmPassword) next.confirmPassword = 'Passwords do not match';
    if (!agreeTerms) next.terms = 'You must accept the terms and confirm you are 18 or older';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;
    setLoading(true);
    try {
      const r = await api<RegisterResult>('/api/auth/register', {
        method: 'POST',
        json: { displayName: displayName.trim(), email: email.trim(), password, birthDate, acceptTerms: true },
      });
      setResult(r.data);
    } catch (err) {
      if (err instanceof ClientApiError) {
        if (err.code === 'AGE_RESTRICTED') setRestricted(true);
        else if (err.details) {
          setErrors(Object.fromEntries(Object.entries(err.details).map(([k, v]) => [k, v[0]])));
          setFormError(err.message);
        } else setFormError(err.status === 429 ? 'Too many attempts. Please wait a few minutes and try again.' : err.message);
      } else setFormError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (restricted) {
    return (
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Not available</CardTitle>
          <CardDescription>Cute Kitty is only for adults aged 18 and over.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6 text-center text-sm text-text-muted">
          We can&apos;t create an account for you.
        </CardContent>
      </Card>
    );
  }

  if (result) {
    const created = Boolean(result.userId);
    return (
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">{created ? 'Account created' : 'Check your email'}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pt-6 text-center text-sm text-text-secondary" data-testid="register-result">
          {created ? (
            result.emailSent ? (
              <p>We sent a verification link to <strong>{email}</strong>. Verify your email to start chatting.</p>
            ) : result.emailConfigured ? (
              <p>Your account is ready, but we couldn&apos;t send the verification email. You can request another one from your dashboard.</p>
            ) : (
              <p>Your account is ready. Email delivery is not configured on this server, so no verification email was sent.</p>
            )
          ) : (
            <p>If this email can be registered, you will receive a message with next steps. If you already have an account, try signing in.</p>
          )}
          <Link href={created ? '/dashboard' : '/login'}>
            <Button className="w-full">{created ? 'Continue to dashboard' : 'Go to sign in'}</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">Create Account</CardTitle>
        <CardDescription>For adults aged 18 and over</CardDescription>
      </CardHeader>

      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {formError && (
            <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {formError}
            </div>
          )}
          <Input label="Display Name" name="displayName" type="text" placeholder="Your name" autoComplete="nickname" value={displayName} onChange={(e) => setDisplayName(e.target.value)} error={errors.displayName} />
          <Input label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
          <Input
            label="Date of birth"
            name="birthDate"
            type="date"
            max={today}
            autoComplete="bday"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            error={errors.birthDate}
            hint="You must be 18 or older. Self-declared; used only to confirm eligibility."
          />
          <div className="flex flex-col gap-2">
            <Input label="Password" name="password" type="password" placeholder="At least 8 characters" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
            {strength !== 'empty' && (
              <div className="flex items-center gap-2" aria-live="polite">
                <div className="flex flex-1 gap-1">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className={cn('h-1 flex-1 rounded-full', i <= strengthConfig[strength].bars ? strengthConfig[strength].color : 'bg-border-subtle')} />
                  ))}
                </div>
                <span className="text-xs text-text-muted">{strengthConfig[strength].label}</span>
              </div>
            )}
          </div>
          <Input label="Confirm Password" name="confirmPassword" type="password" placeholder="Repeat your password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} error={errors.confirmPassword} />

          <div className="flex flex-col gap-1">
            <label className="flex cursor-pointer items-start gap-2 text-sm text-text-secondary">
              <input
                type="checkbox"
                name="acceptTerms"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-border bg-surface accent-accent-purple"
              />
              <span>I confirm I am 18 or older and accept the terms of service.</span>
            </label>
            {errors.terms && <p className="text-xs text-red-400" role="alert">{errors.terms}</p>}
          </div>

          <Button type="submit" className="w-full" loading={loading} disabled={loading}>
            Create Account
          </Button>

          <p className="text-center text-sm text-text-muted">
            Already have an account?{' '}
            <Link href="/login" className="font-medium text-accent-purple-light transition-colors hover:text-accent-purple">
              Sign in
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
