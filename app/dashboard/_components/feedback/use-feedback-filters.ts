import { Feedback, FeedbackStatus } from '@/types/feedback';
import { NpsSegment, npsSegment } from '@/utils/feedback';
import { normalizeText } from '@/utils/format';
import { useListState } from '../shared/use-list-state';

export type FeedbackFilters = {
  search: string;
  segment: NpsSegment | 'all';
  status: FeedbackStatus | 'all';
  comment: 'all' | 'with' | 'without';
  sort: 'recent' | 'oldest' | 'lowest' | 'highest';
};

const DEFAULT_FILTERS: FeedbackFilters = {
  search: '',
  segment: 'all',
  status: 'all',
  comment: 'all',
  sort: 'recent',
};

const createdAt = (feedback: Feedback) => new Date(feedback.created_at).getTime();

const compare: Record<FeedbackFilters['sort'], (a: Feedback, b: Feedback) => number> = {
  recent: (a, b) => createdAt(b) - createdAt(a),
  oldest: (a, b) => createdAt(a) - createdAt(b),
  lowest: (a, b) => a.nps_score - b.nps_score || createdAt(b) - createdAt(a),
  highest: (a, b) => b.nps_score - a.nps_score || createdAt(b) - createdAt(a),
};

const filterAndSort = (items: Feedback[], filters: FeedbackFilters) => {
  const search = normalizeText(filters.search);
  return items
    .filter(
      (item) =>
        (!search ||
          normalizeText(item.comment).includes(search) ||
          normalizeText(item.device_id).includes(search)) &&
        (filters.segment === 'all' || npsSegment(item.nps_score) === filters.segment) &&
        (filters.status === 'all' || item.status === filters.status) &&
        (filters.comment === 'all' || (filters.comment === 'with') === item.comment.length > 0)
    )
    .sort(compare[filters.sort]);
};

export const useFeedbackFilters = (items: Feedback[]) =>
  useListState(items, DEFAULT_FILTERS, filterAndSort);
