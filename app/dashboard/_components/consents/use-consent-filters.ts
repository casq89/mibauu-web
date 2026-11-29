import { Consent } from '@/types/consents';
import { normalizeText } from '@/utils/format';
import { useListState } from '../shared/use-list-state';

export type ConsentFilters = {
  search: string;
  /** '' = all, otherwise `<option name>|yes` or `<option name>|no`. */
  option: string;
  sort: 'recent' | 'oldest';
};

const DEFAULT_FILTERS: ConsentFilters = { search: '', option: '', sort: 'recent' };

export const optionFilterValue = (name: string, accepted: boolean) =>
  `${name}|${accepted ? 'yes' : 'no'}`;

const matchesOption = (consent: Consent, option: string) => {
  if (!option) return true;
  const separator = option.lastIndexOf('|');
  const name = option.slice(0, separator);
  const accepted = option.slice(separator + 1) === 'yes';
  const found = consent.consent_options.find((item) => item.name === name);
  return found !== undefined && found.enable === accepted;
};

const updatedAt = (consent: Consent) => new Date(consent.updated_at).getTime();

const filterAndSort = (consents: Consent[], filters: ConsentFilters) => {
  const search = normalizeText(filters.search);
  return consents
    .filter(
      (consent) =>
        (!search || normalizeText(consent.device_id).includes(search)) &&
        matchesOption(consent, filters.option)
    )
    .sort((a, b) =>
      filters.sort === 'recent' ? updatedAt(b) - updatedAt(a) : updatedAt(a) - updatedAt(b)
    );
};

export const useConsentFilters = (consents: Consent[]) =>
  useListState(consents, DEFAULT_FILTERS, filterAndSort);

export type OptionSummary = { name: string; description: string; accepted: number; total: number };

/** Acceptance count per option name, across all devices (in first-seen order). */
export const summarizeOptions = (consents: Consent[]): OptionSummary[] => {
  const summary = new Map<string, OptionSummary>();
  for (const consent of consents) {
    for (const option of consent.consent_options) {
      const entry = summary.get(option.name) ?? {
        name: option.name,
        description: option.description,
        accepted: 0,
        total: 0,
      };
      entry.total += 1;
      if (option.enable) entry.accepted += 1;
      summary.set(option.name, entry);
    }
  }
  return [...summary.values()];
};
