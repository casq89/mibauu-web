/**
 * Builds the `SET` clause of an UPDATE from a patch object. Only `allowedColumns` are
 * used (column names are never taken from user input); undefined values are skipped.
 * Placeholders start at `$<startIndex>`.
 */
export const buildSetClause = <T extends Record<string, unknown>>(
  patch: T,
  allowedColumns: readonly (keyof T & string)[],
  startIndex = 1
) => {
  const assignments: string[] = [];
  const values: unknown[] = [];

  for (const column of allowedColumns) {
    const value = patch[column];
    if (value === undefined) continue;
    values.push(value);
    assignments.push(`"${column}" = $${startIndex + values.length - 1}`);
  }

  return { clause: assignments.join(', '), values };
};
