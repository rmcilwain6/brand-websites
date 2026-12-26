/** "$225.00", "-$15.00". Documents always show cents, unlike the marketing site. */
export const formatCents = (cents: number): string =>
  new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' })
    .format(cents / 100)
    .replace('\u2212', '-');

/** "January 5, 2027" from "2027-01-05". Returns the input if it isn't a date. */
export const formatDateOnly = (value: string): string => {
  const date = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-CA', { dateStyle: 'long', timeZone: 'UTC' }).format(date);
};
