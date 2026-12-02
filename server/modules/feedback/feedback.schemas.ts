import { z } from 'zod';

/** Staff follow-up of an answer ("close the loop"); any status can move to any other. */
export const FEEDBACK_STATUSES = ['new', 'reviewed', 'resolved'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

/** A device can answer the same survey once in this window. */
export const FEEDBACK_COOLDOWN_HOURS = 24;

export const MAX_FEEDBACK_ANSWERS = 10;
export const MAX_FEEDBACK_COMMENT = 500;

const text = (max: number) =>
  z.string().trim().max(max, `must be at most ${max} characters`);
const requiredText = (max: number) => text(max).min(1, 'is required');

const answerValueSchema = z.union([
  text(100),
  z.number().finite(),
  z.array(text(50)).max(20, 'must have at most 20 values'),
]);

/** Body of POST /api/mobile/feedback (JSON, sent by the mobile app). */
export const createFeedbackSchema = z.object({
  device_id: requiredText(100),
  survey_id: requiredText(50),
  survey_version: z.number().int().positive(),
  trigger: text(50).default(''),
  nps_score: z.number().int().min(0, 'must be between 0 and 10').max(10, 'must be between 0 and 10'),
  answers: z
    .array(z.object({ question_id: requiredText(50), value: answerValueSchema }))
    .max(MAX_FEEDBACK_ANSWERS, `must have at most ${MAX_FEEDBACK_ANSWERS} answers`)
    .default([]),
  comment: text(MAX_FEEDBACK_COMMENT).default(''),
  app_version: text(20).default(''),
  platform: text(20).default(''),
});

/** Body of PUT /api/feedback/:id (dashboard). */
export const updateFeedbackStatusSchema = z.object({
  status: z.enum(FEEDBACK_STATUSES),
});

export type CreateFeedbackInput = z.infer<typeof createFeedbackSchema>;
