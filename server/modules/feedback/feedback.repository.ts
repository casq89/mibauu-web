import 'server-only';
import { query, type Queryable } from '@/server/db/pool';
import type { WithCustomer } from '@/server/modules/customers/customers.schemas';
import type { CreateFeedbackInput, FeedbackStatus } from './feedback.schemas';

export type FeedbackRow = {
  id: number;
  device_id: string;
  survey_id: string;
  survey_version: number;
  trigger: string;
  nps_score: number;
  answers: CreateFeedbackInput['answers'];
  comment: string;
  app_version: string;
  platform: string;
  status: FeedbackStatus;
  created_at: Date;
  updated_at: Date;
};

export const feedbackRepository = {
  findAll: () => query<FeedbackRow>(`SELECT * FROM feedback ORDER BY id DESC`),

  findById: (id: number) => query<FeedbackRow>(`SELECT * FROM feedback WHERE id = $1`, [id]),

  /**
   * Serializes the answers of one device to one survey until the transaction ends, so two
   * requests sent at the same time cannot both pass the 24-hour check.
   */
  lockDeviceSurvey: (tx: Queryable, deviceId: string, surveyId: string) =>
    tx(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`feedback:${deviceId}:${surveyId}`]),

  existsSince: async (tx: Queryable, deviceId: string, surveyId: string, hours: number) => {
    const rows = await tx(
      `SELECT 1 FROM feedback
        WHERE device_id = $1 AND survey_id = $2
          AND created_at > now() - make_interval(hours => $3)
        LIMIT 1`,
      [deviceId, surveyId, hours]
    );
    return rows.length > 0;
  },

  insert: (tx: Queryable, input: WithCustomer<CreateFeedbackInput>) =>
    tx<FeedbackRow>(
      `INSERT INTO feedback
         (device_id, survey_id, survey_version, trigger, nps_score, answers, comment, app_version, platform,
          customer_id)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10)
       RETURNING *`,
      [
        input.device_id,
        input.survey_id,
        input.survey_version,
        input.trigger,
        input.nps_score,
        JSON.stringify(input.answers),
        input.comment,
        input.app_version,
        input.platform,
        input.customer_id ?? null,
      ]
    ),

  updateStatus: (id: number, status: FeedbackStatus) =>
    query<FeedbackRow>(
      `UPDATE feedback SET status = $2, updated_at = now() WHERE id = $1 RETURNING *`,
      [id, status]
    ),
};
