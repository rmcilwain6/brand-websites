/** Matches InvoiceLineSchema: at most $100,000.00 either way. */
const MAX_CENTS = 100_000_00;

/**
 * Cents from dollars as typed: "7", "7.50", "1,000", "$1,000.00", "-50". Null when it isn't an
 * amount. Works on the digits, so nothing is lost to floating point.
 */
export const parseDollars = (input: string): number | null => {
  const text = input.replace(/\s/g, '').replace(/^\u2212/, '-');
  const match = /^(-?)\$?(\d{1,3}(?:,\d{3})+|\d+)?(?:\.(\d{0,2}))?$/.exec(text);
  if (!match) return null;
  const [, sign, whole = '', fraction = ''] = match;
  if (!whole && !fraction) return null;

  const cents = Number(whole.replace(/,/g, '')) * 100 + Number(fraction.padEnd(2, '0'));
  if (cents > MAX_CENTS) return null;
  return sign && cents ? -cents : cents;
};

/** Plain dollars for an input or a spreadsheet: "1000.00", "-50.00". */
export const centsToDollars = (cents: number): string => {
  const digits = String(Math.abs(cents)).padStart(3, '0');
  return `${cents < 0 ? '-' : ''}${digits.slice(0, -2)}.${digits.slice(-2)}`;
};
