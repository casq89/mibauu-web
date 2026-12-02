import { z } from 'zod';

/** A device can send this many contact messages in the window below (failed sends do not count). */
export const CONTACT_LIMIT_PER_DEVICE = 3;
export const CONTACT_WINDOW_HOURS = 24;

export const MAX_CONTACT_MESSAGE = 2000;

/** pending -> sent | failed (Resend did not accept the email). */
export const CONTACT_EMAIL_STATUSES = ['pending', 'sent', 'failed'] as const;
export type ContactEmailStatus = (typeof CONTACT_EMAIL_STATUSES)[number];

const text = (max: number) =>
  z.string().trim().max(max, `must be at most ${max} characters`);
const requiredText = (max: number) => text(max).min(1, 'is required');

/** Body of POST /api/mobile/contact (JSON, sent by the mobile app). There is no recipient field. */
export const createContactMessageSchema = z.object({
  device_id: requiredText(100),
  name: requiredText(100),
  email: z.string().trim().toLowerCase().max(254).email('must be a valid email'),
  phone: text(30).default(''),
  message: requiredText(MAX_CONTACT_MESSAGE),
  app_version: text(20).default(''),
  platform: text(20).default(''),
});

export type CreateContactMessageInput = z.infer<typeof createContactMessageSchema>;
