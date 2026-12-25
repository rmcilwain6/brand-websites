import { todayInBC } from '@repo/core';
import { type Prisma, prisma } from '@repo/db';

export type InvoiceCounterView = {
  year: number;
  /** The last number used. The next invoice gets the one after. */
  lastSequence: number;
  /** The highest number already on an invoice here. The counter can't go below it. */
  highestIssued: number;
};

/** The year invoices are numbered in right now. */
export const currentInvoiceYear = (now: Date = new Date()): number =>
  Number(todayInBC(now).slice(0, 4));

const NUMBER_PATTERN = /^EAC-(\d{4})-(\d+)$/;

/** The highest sequence per year. Compared as numbers: as text, 1000 sorts before 999. */
export const highestSequences = (numbers: readonly (string | null)[]): Map<number, number> => {
  const highest = new Map<number, number>();
  for (const number of numbers) {
    const match = NUMBER_PATTERN.exec(number ?? '');
    if (!match) continue;
    const year = Number(match[1]);
    highest.set(year, Math.max(highest.get(year) ?? 0, Number(match[2])));
  }
  return highest;
};

const issuedSequences = async (
  db: Pick<Prisma.TransactionClient, 'invoice'>,
  year?: number
): Promise<Map<number, number>> => {
  const rows = await db.invoice.findMany({
    where: { number: year ? { startsWith: `EAC-${year}-` } : { not: null } },
    select: { number: true }
  });
  return highestSequences(rows.map((row) => row.number));
};

/** This year plus every year with a counter or an invoice, newest first. */
export const loadInvoiceCounters = async (): Promise<InvoiceCounterView[]> => {
  const [counters, highest] = await Promise.all([
    prisma.invoiceCounter.findMany(),
    issuedSequences(prisma)
  ]);
  const saved = new Map(counters.map((c) => [c.year, c.lastSequence]));
  const years = new Set([currentInvoiceYear(), ...saved.keys(), ...highest.keys()]);
  return [...years]
    .sort((a, b) => b - a)
    .map((year) => ({
      year,
      lastSequence: saved.get(year) ?? 0,
      highestIssued: highest.get(year) ?? 0
    }));
};

export class CounterTooLowError extends Error {
  constructor(readonly highestIssued: number) {
    super('COUNTER_TOO_LOW');
  }
}

/**
 * Sets the last number used. The write comes first so it holds the row's lock: an invoice being
 * issued at the same moment is either already visible to the check, or waits for this to finish.
 */
export const setInvoiceCounter = async (
  year: number,
  lastSequence: number
): Promise<InvoiceCounterView> =>
  prisma.$transaction(async (tx) => {
    await tx.invoiceCounter.upsert({
      where: { year },
      create: { year, lastSequence },
      update: { lastSequence }
    });
    const highestIssued = (await issuedSequences(tx, year)).get(year) ?? 0;
    if (lastSequence < highestIssued) throw new CounterTooLowError(highestIssued);
    return { year, lastSequence, highestIssued };
  });
