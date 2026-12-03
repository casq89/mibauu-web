import 'server-only';
import { getEnv } from '@/server/config/env';
import { withTransaction } from '@/server/db/pool';
import { badGateway, serviceUnavailable, tooManyRequests } from '@/server/http/errors';
import type { WithCustomer } from '@/server/modules/customers/customers.schemas';
import { escapeHtml, isEmailConfigured, sendEmail } from '@/server/modules/email/email.service';
import { contactRepository, type ContactMessageRow } from './contact.repository';
import {
  CONTACT_LIMIT_PER_DEVICE,
  CONTACT_WINDOW_HOURS,
  type CreateContactMessageInput,
} from './contact.schemas';

/** One line, for the subject (no line breaks from user input). */
const singleLine = (value: string) => value.replace(/\s+/g, ' ').trim();

/** The email the staff receive (Spanish: it is read by people, not by code). */
const buildEmail = (row: ContactMessageRow) => {
  const fields: [string, string][] = [
    ['Nombre', row.name],
    ['Email', row.email],
    ['Teléfono', row.phone || '—'],
    ['Plataforma', [row.platform, row.app_version].filter(Boolean).join(' ') || '—'],
    ['Mensaje #', String(row.id)],
  ];

  const html = `
    <h2>Nuevo mensaje desde la app</h2>
    <table cellpadding="4">
      ${fields.map(([label, value]) => `<tr><td><b>${label}</b></td><td>${escapeHtml(value)}</td></tr>`).join('')}
    </table>
    <p style="white-space: pre-wrap">${escapeHtml(row.message)}</p>
    <p style="color: #888">Responde a este correo para contestarle directamente al cliente.</p>`;

  const text = [
    'Nuevo mensaje desde la app',
    '',
    ...fields.map(([label, value]) => `${label}: ${value}`),
    '',
    row.message,
    '',
    'Responde a este correo para contestarle directamente al cliente.',
  ].join('\n');

  return { subject: `Contacto desde la app: ${singleLine(row.name)}`, html, text };
};

export const contactService = {
  /**
   * Stores the message and emails it to CONTACT_EMAIL_TO with the customer as reply-to.
   * 503 without email configured (nothing stored); 429 over the per-device limit; 502 if
   * Resend fails (kept as `failed`, which does not count towards the limit).
   */
  create: async (input: WithCustomer<CreateContactMessageInput>) => {
    if (!isEmailConfigured()) throw serviceUnavailable('Email is not configured');

    const [row] = await withTransaction(async (tx) => {
      await contactRepository.lockDevice(tx, input.device_id);
      const recent = await contactRepository.countSince(tx, input.device_id, CONTACT_WINDOW_HOURS);
      if (recent >= CONTACT_LIMIT_PER_DEVICE) {
        throw tooManyRequests(
          `At most ${CONTACT_LIMIT_PER_DEVICE} contact messages per device every ${CONTACT_WINDOW_HOURS} hours`
        );
      }
      return contactRepository.insert(tx, input);
    });

    let emailId: string;
    try {
      emailId = await sendEmail({
        to: getEnv().CONTACT_EMAIL_TO,
        replyTo: row.email,
        idempotencyKey: `contact-message/${row.id}`,
        ...buildEmail(row),
      });
    } catch (error) {
      console.error('[contact] email not sent', row.id, error);
      await contactRepository.setEmailResult(row.id, 'failed', null);
      throw badGateway('The message could not be sent');
    }

    return contactRepository.setEmailResult(row.id, 'sent', emailId);
  },
};
