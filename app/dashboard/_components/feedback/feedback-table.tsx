'use client';

import React from 'react';
import { Feedback, FeedbackStatus } from '@/types/feedback';
import {
  answerReasons,
  FEEDBACK_STATUS_LABELS,
  FEEDBACK_STATUSES,
  NPS_SEGMENT_LABELS,
  npsSegment,
  NpsSegment,
  PLATFORM_LABELS,
  reasonLabel,
  SURVEY_LABELS,
  TRIGGER_LABELS,
} from '@/utils/feedback';
import { formatDateTime } from '@/utils/format';
import { Badge, BadgeTone } from '../shared/ui';
import { selectClass } from '../shared/toolbar';

type FeedbackTableProps = {
  items: Feedback[];
  onStatusChange: (id: number, status: FeedbackStatus) => void;
  /** Answer whose status is being saved (its select is disabled meanwhile). */
  pendingId: number | null;
};

const SEGMENT_TONES: Record<NpsSegment, BadgeTone> = {
  promoter: 'green',
  passive: 'amber',
  detractor: 'red',
};

const SEGMENT_SCORE_CLASSES: Record<NpsSegment, string> = {
  promoter: 'bg-green-50 text-green-700 ring-green-200',
  passive: 'bg-amber-50 text-amber-800 ring-amber-200',
  detractor: 'bg-red-50 text-red-700 ring-red-200',
};

/** The score in a colored square plus the segment name (color is never the only cue). */
const Score = ({ score }: { score: number }) => {
  const segment = npsSegment(score);
  return (
    <div className="flex items-center gap-2">
      <span
        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-base font-semibold tabular-nums ring-1 ring-inset ${SEGMENT_SCORE_CLASSES[segment]}`}
        aria-label={`Nota ${score} de 10`}
      >
        {score}
      </span>
      <Badge tone={SEGMENT_TONES[segment]}>{NPS_SEGMENT_LABELS[segment]}</Badge>
    </div>
  );
};

const Reasons = ({ item }: { item: Feedback }) => {
  const reasons = answerReasons(item);
  if (reasons.length === 0) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {reasons.map((reason) => (
        <Badge key={reason} tone="gray">
          {reasonLabel(reason)}
        </Badge>
      ))}
    </div>
  );
};

const Comment = ({ item }: { item: Feedback }) =>
  item.comment ? (
    <p className="whitespace-pre-line break-words text-sm text-gray-800">{item.comment}</p>
  ) : (
    <p className="text-sm italic text-gray-400">Sin comentario</p>
  );

const Context = ({ item }: { item: Feedback }) => {
  const parts = [
    PLATFORM_LABELS[item.platform] ?? item.platform,
    item.app_version ? `v${item.app_version}` : '',
    TRIGGER_LABELS[item.trigger] ?? item.trigger,
  ].filter(Boolean);
  return (
    <div className="space-y-1 text-xs text-gray-500">
      <p title={`${item.survey_id} v${item.survey_version}`}>{SURVEY_LABELS[item.survey_id] ?? item.survey_id}</p>
      {parts.length ? <p>{parts.join(' · ')}</p> : null}
      <code className="block max-w-[11rem] truncate rounded bg-gray-100 px-1.5 py-0.5 text-gray-700" title={item.device_id}>
        {item.device_id}
      </code>
    </div>
  );
};

const StatusPicker = ({
  item,
  onChange,
  disabled,
}: {
  item: Feedback;
  onChange: (id: number, status: FeedbackStatus) => void;
  disabled: boolean;
}) => (
  <label>
    <span className="sr-only">Estado de la opinión #{item.id}</span>
    <select
      className={`${selectClass} min-w-[8.5rem]`}
      value={item.status}
      disabled={disabled}
      onChange={(event) => onChange(item.id, event.target.value as FeedbackStatus)}
    >
      {FEEDBACK_STATUSES.map((status) => (
        <option key={status} value={status}>
          {FEEDBACK_STATUS_LABELS[status]}
        </option>
      ))}
    </select>
  </label>
);

export const FeedbackTable = ({ items, onStatusChange, pendingId }: FeedbackTableProps) => (
  <>
    <div className="hidden overflow-x-auto md:block">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
          <tr>
            <th scope="col" className="py-3 pl-4 pr-3">Nota</th>
            <th scope="col" className="px-3 py-3">Opinión</th>
            <th scope="col" className="px-3 py-3">Origen</th>
            <th scope="col" className="px-3 py-3">Fecha</th>
            <th scope="col" className="py-3 pl-3 pr-4">Seguimiento</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-surface">
          {items.map((item) => (
            <tr key={item.id} className={`align-top hover:bg-gray-50 ${item.status === 'resolved' ? 'opacity-70' : ''}`}>
              <td className="py-3 pl-4 pr-3">
                <Score score={item.nps_score} />
              </td>
              <td className="max-w-md px-3 py-3">
                <Comment item={item} />
                <Reasons item={item} />
              </td>
              <td className="px-3 py-3">
                <Context item={item} />
              </td>
              <td className="whitespace-nowrap px-3 py-3 text-sm text-gray-600">{formatDateTime(item.created_at)}</td>
              <td className="py-3 pl-3 pr-4">
                <StatusPicker item={item} onChange={onStatusChange} disabled={pendingId === item.id} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <ul className="divide-y divide-gray-100 md:hidden">
      {items.map((item) => (
        <li key={item.id} className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <Score score={item.nps_score} />
            <p className="text-xs text-gray-500">{formatDateTime(item.created_at)}</p>
          </div>
          <div>
            <Comment item={item} />
            <Reasons item={item} />
          </div>
          <Context item={item} />
          <StatusPicker item={item} onChange={onStatusChange} disabled={pendingId === item.id} />
        </li>
      ))}
    </ul>
  </>
);
