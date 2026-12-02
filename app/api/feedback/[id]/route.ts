import { handleAuthed } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { updateFeedbackStatusSchema } from '@/server/modules/feedback/feedback.schemas';
import { feedbackService } from '@/server/modules/feedback/feedback.service';

type Params = { id: string };

export const GET = handleAuthed<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'feedback');
  return ok(await feedbackService.getById(id));
});

/** Only the follow-up status can change; the answer itself is never edited. */
export const PUT = handleAuthed<Params>(async (req, { params }) => {
  const id = parseId((await params).id, 'feedback');
  const { status } = validate(updateFeedbackStatusSchema, await readJson(req));
  return ok(await feedbackService.updateStatus(id, status));
});
