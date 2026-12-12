// =============================================================
// src/services/email/index.ts
// Transactional email over SMTP (nodemailer). Provider-independent: any SMTP service works.
// If SMTP is not configured, sending FAILS with EmailNotConfiguredError; it never pretends to send.
//
// Required env: SMTP_HOST, EMAIL_FROM. Optional: SMTP_PORT (587), SMTP_SECURE ("true" for 465),
// SMTP_USER, SMTP_PASS, NEXT_PUBLIC_APP_URL (links in emails).
// =============================================================

import nodemailer, { type Transporter } from 'nodemailer';

export class EmailNotConfiguredError extends Error {
  constructor() {
    super('Email is not configured (SMTP_HOST and EMAIL_FROM are required).');
    this.name = 'EmailNotConfiguredError';
  }
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.EMAIL_FROM);
}

/** Email verification is enforced for AI features when email can actually be delivered (or when forced). */
export function isEmailVerificationEnforced(): boolean {
  return isEmailConfigured() || process.env.REQUIRE_EMAIL_VERIFICATION === 'true';
}

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
}

let cached: { key: string; transport: Transporter } | null = null;

function getTransport(): Transporter {
  if (!isEmailConfigured()) throw new EmailNotConfiguredError();
  const key = [process.env.SMTP_HOST, process.env.SMTP_PORT, process.env.SMTP_SECURE, process.env.SMTP_USER].join('|');
  if (cached && cached.key === key) return cached.transport;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? '' } : undefined,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
  cached = { key, transport };
  return transport;
}

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendEmail(mail: OutgoingEmail): Promise<{ messageId: string }> {
  const info = await getTransport().sendMail({ from: process.env.EMAIL_FROM, ...mail });
  return { messageId: String(info.messageId) };
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function layout(title: string, body: string, link: string, cta: string): string {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#111">
<h2>${escapeHtml(title)}</h2><p>${escapeHtml(body)}</p>
<p><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 20px;background:#7c3aed;color:#fff;border-radius:8px;text-decoration:none">${escapeHtml(cta)}</a></p>
<p style="font-size:12px;color:#555">If the button does not work, copy this link into your browser:<br>${escapeHtml(link)}</p>
<p style="font-size:12px;color:#555">If you did not request this, you can ignore this email.</p></div>`;
}

export function verificationLink(token: string): string {
  return `${appUrl()}/verify-email?token=${encodeURIComponent(token)}`;
}
export function resetLink(token: string): string {
  return `${appUrl()}/reset-password?token=${encodeURIComponent(token)}`;
}

export async function sendVerificationEmail(to: string, token: string) {
  const link = verificationLink(token);
  return sendEmail({
    to,
    subject: 'Verify your email for Cute Kitty',
    text: `Welcome to Cute Kitty!\n\nVerify your email address (link valid for 24 hours):\n${link}\n\nIf you did not create an account, ignore this email.`,
    html: layout('Verify your email', 'Confirm your email address to finish setting up your account. This link is valid for 24 hours.', link, 'Verify email'),
  });
}

export async function sendPasswordResetEmail(to: string, token: string) {
  const link = resetLink(token);
  return sendEmail({
    to,
    subject: 'Reset your Cute Kitty password',
    text: `We received a request to reset your password (link valid for 1 hour):\n${link}\n\nIf you did not request this, ignore this email; your password will not change.`,
    html: layout('Reset your password', 'Use the button below to choose a new password. This link is valid for 1 hour.', link, 'Reset password'),
  });
}
