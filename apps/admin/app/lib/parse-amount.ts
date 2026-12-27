/** Turning what someone types into cents or a whole number. Safe for client components. */

/** The most a price can be: $100,000, matching ContractDetailsSchema. */
export const MAX_CENTS = 100_000_00;

/**
 * Dollars as typed to cents: "7", "7.50", "$1,000". Blank is 0. Returns null when it isn't an
 * amount. Reads the digits rather than multiplying, so nothing is lost to float rounding.
 */
export const parseDollars = (input: string): number | null => {
  const typed = input.trim().replace(/^\$\s*/, '');
  if (!typed) return 0;
  const match = /^(\d{1,3}(?:,\d{3})+|\d*)(?:\.(\d{0,2}))?$/.exec(typed);
  if (!match || !/\d/.test(typed)) return null;
  const dollars = match[1].replace(/,/g, '');
  const cents = Number(`${dollars}${(match[2] ?? '').padEnd(2, '0')}`);
  return cents <= MAX_CENTS ? cents : null;
};

/** Cents for an input box: "7", "7.50", "1000". */
export const dollarsForInput = (cents: number): string => {
  const rest = cents % 100;
  const dollars = String((cents - rest) / 100);
  return rest ? `${dollars}.${String(rest).padStart(2, '0')}` : dollars;
};

/** A whole number from 0 to `max`, or null when it isn't one. Blank is also null. */
export const parseCount = (input: string, max: number): number | null => {
  const typed = input.trim().replace(/,(?=\d{3}\b)/g, '');
  return /^\d+$/.test(typed) && Number(typed) <= max ? Number(typed) : null;
};
