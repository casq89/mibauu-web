import { handle } from '@/server/http/handler';
import { created } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { createFeedbackSchema } from '@/server/modules/feedback/feedback.schemas';
import { feedbackService } from '@/server/modules/feedback/feedback.service';

/** Stores an NPS survey answer from the app (one per device and survey every 24 hours). */
export const POST = handle(async (req) => {
  const input = validate(createFeedbackSchema, await readJson(req));
  return created(await feedbackService.create(input));
});
