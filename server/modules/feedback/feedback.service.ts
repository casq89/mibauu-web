import 'server-only';
import { withTransaction } from '@/server/db/pool';
import { notFound, tooManyRequests } from '@/server/http/errors';
import type { WithCustomer } from '@/server/modules/customers/customers.schemas';
import { feedbackRepository } from './feedback.repository';
import {
  FEEDBACK_COOLDOWN_HOURS,
  type CreateFeedbackInput,
  type FeedbackStatus,
} from './feedback.schemas';

export const feedbackService = {
  list: () => feedbackRepository.findAll(),

  getById: (id: number) => feedbackRepository.findById(id),

  /** One answer per device and survey every 24 hours (429 otherwise; nothing is stored). */
  create: (input: WithCustomer<CreateFeedbackInput>) =>
    withTransaction(async (tx) => {
      await feedbackRepository.lockDeviceSurvey(tx, input.device_id, input.survey_id);
      const recent = await feedbackRepository.existsSince(
        tx,
        input.device_id,
        input.survey_id,
        FEEDBACK_COOLDOWN_HOURS
      );
      if (recent) {
        throw tooManyRequests(
          `Feedback for this survey was already sent in the last ${FEEDBACK_COOLDOWN_HOURS} hours`
        );
      }
      return feedbackRepository.insert(tx, input);
    }),

  updateStatus: async (id: number, status: FeedbackStatus) => {
    const rows = await feedbackRepository.updateStatus(id, status);
    if (rows.length === 0) throw notFound('Feedback not found');
    return rows;
  },
};
