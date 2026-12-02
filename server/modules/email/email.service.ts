import 'server-only';
import { getEnv } from '@/server/config/env';

const DEFAULT_RESEND_API_URL = 'https://api.resend.com';
const REQUEST_TIMEOUT_MS = 10_000;

export type EmailMessage = {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  /** Where replies go (e.g. the customer who wrote the message). */
  replyTo?: string;
  /** Resend ignores a repeated send with the same key (24 h), so a retry never duplicates. */
  idempotencyKey?: string;
};

/** True when the server can send email (the Resend API key is set). */
export const isEmailConfigured = () => Boolean(getEnv().RESEND_API_KEY);

/** Escapes text before putting it inside an HTML email. */
export const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Sends one email through Resend, always from EMAIL_FROM, and returns Resend's email id.
 * Internal only: recipients are decided by the server, never taken from a public request.
 * Throws when email is not configured or Resend does not accept the email.
 */
export const sendEmail = async (message: EmailMessage): Promise<string> => {
  const env = getEnv();
  if (!env.RESEND_API_KEY) throw new Error('Email is not configured (RESEND_API_KEY)');

  const headers: Record<string, string> = {
    Authorization: `Bearer ${env.RESEND_API_KEY}`,
    'Content-Type': 'application/json',
  };
  if (message.idempotencyKey) headers['Idempotency-Key'] = message.idempotencyKey;

  const response = await fetch(`${env.RESEND_API_URL ?? DEFAULT_RESEND_API_URL}/emails`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: Array.isArray(message.to) ? message.to : [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      ...(message.replyTo ? { reply_to: message.replyTo } : {}),
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: 'no-store',
  });

  const body = (await response.json().catch(() => null)) as { id?: string; message?: string } | null;
  if (!response.ok || !body?.id) {
    throw new Error(`Resend answered ${response.status}: ${body?.message ?? 'no id in the response'}`);
  }
  return body.id;
};
