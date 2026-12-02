import { handleAuthed } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { feedbackService } from '@/server/modules/feedback/feedback.service';

/** Newest first. */
export const GET = handleAuthed(async () => ok(await feedbackService.list()));
