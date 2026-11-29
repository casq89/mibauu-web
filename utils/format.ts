const priceFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

/** 45000 -> "$ 45.000" */
export const formatPrice = (value: number) => priceFormatter.format(value);

const dateTimeFormatter = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** "28 nov 2026, 6:05 p. m." */
export const formatDateTime = (value: string | Date) => dateTimeFormatter.format(new Date(value));

/** Lowercase and without accents, for accent-insensitive search. */
export const normalizeText = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
