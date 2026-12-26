const parts = (number: string): [number, number] => {
  const match = /(\d+)-(\d+)$/.exec(number);
  return match ? [Number(match[1]), Number(match[2])] : [0, 0];
};

/** Oldest first. Compares as numbers, so EAC-2027-1000 comes after EAC-2027-999. */
export const compareInvoiceNumbers = (a: string, b: string): number => {
  const [yearA, sequenceA] = parts(a);
  const [yearB, sequenceB] = parts(b);
  return yearA - yearB || sequenceA - sequenceB;
};
