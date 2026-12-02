import { Feedback, FeedbackStatus } from '@/types/feedback';

// The survey is defined in the mobile app (`src/feedback/feedbackSurvey/`): question and
// option ids must match it. Unknown ids (a newer app version) are shown as they arrive.

export const FEEDBACK_STATUSES: FeedbackStatus[] = ['new', 'reviewed', 'resolved'];

export const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  new: 'Nueva',
  reviewed: 'Revisada',
  resolved: 'Resuelta',
};

export const SURVEY_LABELS: Record<string, string> = {
  app_nps: 'Recomendación de la app',
};

export const TRIGGER_LABELS: Record<string, string> = {
  profile: 'Perfil',
};

export const PLATFORM_LABELS: Record<string, string> = {
  ios: 'iOS',
  android: 'Android',
};

/** Question `reasons` of `app_nps`: what to improve (0–8) or what they like most (9–10). */
export const REASONS_QUESTION_ID = 'reasons';

export const REASON_LABELS: Record<string, string> = {
  catalog: 'Catálogo',
  prices: 'Precios',
  promotions: 'Promociones',
  ease_of_use: 'Facilidad de uso',
  delivery: 'Entrega',
  support: 'Atención',
  other: 'Otro',
};

export const reasonLabel = (id: string) => REASON_LABELS[id] ?? id;

/** NPS segments: 0–6 detractor, 7–8 passive, 9–10 promoter. */
export type NpsSegment = 'detractor' | 'passive' | 'promoter';

export const NPS_SEGMENTS: NpsSegment[] = ['promoter', 'passive', 'detractor'];

export const NPS_SEGMENT_LABELS: Record<NpsSegment, string> = {
  promoter: 'Promotor',
  passive: 'Pasivo',
  detractor: 'Detractor',
};

export const NPS_SEGMENT_PLURALS: Record<NpsSegment, string> = {
  promoter: 'Promotores',
  passive: 'Pasivos',
  detractor: 'Detractores',
};

export const npsSegment = (score: number): NpsSegment =>
  score >= 9 ? 'promoter' : score >= 7 ? 'passive' : 'detractor';

export type NpsBreakdown = Record<NpsSegment, number> & {
  total: number;
  /** -100..100, or null without answers. */
  score: number | null;
};

export const npsBreakdown = (items: Pick<Feedback, 'nps_score'>[]): NpsBreakdown => {
  const counts = { promoter: 0, passive: 0, detractor: 0 };
  for (const item of items) counts[npsSegment(item.nps_score)] += 1;
  const total = items.length;
  const score = total === 0 ? null : Math.round(((counts.promoter - counts.detractor) / total) * 100);
  return { ...counts, total, score };
};

/** "+42" / "-8" / "0" */
export const formatNps = (score: number) => (score > 0 ? `+${score}` : String(score));

/** Reasons chosen in an answer (empty when the question was skipped). */
export const answerReasons = (feedback: Feedback): string[] => {
  const value = feedback.answers.find((a) => a.question_id === REASONS_QUESTION_ID)?.value;
  return Array.isArray(value) ? value : [];
};

/** How many answers chose each reason, most chosen first. */
export const countReasons = (items: Feedback[]) => {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const reason of answerReasons(item)) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([id, count]) => ({ id, label: reasonLabel(id), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
};

/** Period filter of the screen; `all` has no previous period to compare with. */
export type FeedbackPeriod = '30d' | '90d' | 'all';

export const PERIOD_LABELS: Record<FeedbackPeriod, string> = {
  '30d': 'Últimos 30 días',
  '90d': 'Últimos 90 días',
  all: 'Todo el historial',
};

const DAY_MS = 24 * 60 * 60 * 1000;
const PERIOD_DAYS: Record<Exclude<FeedbackPeriod, 'all'>, number> = { '30d': 30, '90d': 90 };

/** Answers in the period and in the period of the same length right before it. */
export const splitByPeriod = (items: Feedback[], period: FeedbackPeriod, now = Date.now()) => {
  if (period === 'all') return { current: items, previous: null };
  const length = PERIOD_DAYS[period] * DAY_MS;
  const current: Feedback[] = [];
  const previous: Feedback[] = [];
  for (const item of items) {
    const age = now - new Date(item.created_at).getTime();
    if (age < length) current.push(item);
    else if (age < 2 * length) previous.push(item);
  }
  return { current, previous };
};
