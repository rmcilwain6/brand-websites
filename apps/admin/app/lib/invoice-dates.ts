import { z } from 'zod';

/** A real calendar day as YYYY-MM-DD. Rejects dates such as 2027-02-30. */
export const DateOnlySchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}, 'Enter a valid date.');

/** Date-only columns are read and written as midnight UTC. */
export const toDbDate = (value: string): Date => new Date(`${value}T00:00:00Z`);
export const fromDbDate = (value: Date | null): string | null =>
  value ? value.toISOString().slice(0, 10) : null;

export const yearOf = (dateOnly: string): number => Number(dateOnly.slice(0, 4));
