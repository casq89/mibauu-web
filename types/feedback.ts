export type FeedbackStatus = 'new' | 'reviewed' | 'resolved';

export type FeedbackAnswer = {
  question_id: string;
  value: string | number | string[];
};

export type Feedback = {
  id: number;
  device_id: string;
  survey_id: string;
  survey_version: number;
  trigger: string;
  nps_score: number;
  answers: FeedbackAnswer[];
  comment: string;
  app_version: string;
  platform: string;
  status: FeedbackStatus;
  created_at: string;
  updated_at: string;
};
