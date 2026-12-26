import {
  type ApiErrorCode,
  type BusinessProfile,
  BusinessProfileSchema,
  ContractDetailsSchema,
  type InvoiceDocument,
  InvoiceDocumentSchema,
  type InvoiceKind,
  type InvoiceLine,
  InvoiceLineSchema,
  balanceInvoiceLines,
  billToFromContract,
  contractTotals,
  createApiError,
  depositInvoiceLines,
  formatInvoiceNumber,
  invoiceProblems,
  invoiceTotalCents,
  jsonError
} from '@repo/core';
import { type Prisma, prisma } from '@repo/db';
import { z } from 'zod';

import { unprintableProblem } from './documents/font-coverage';
import { fromDbDate, toDbDate, yearOf } from './invoice-dates';
import { type InvoiceWarning, invoiceWarnings } from './invoice-warnings';

/** Longer than Prisma's defaults, so invoices issued together wait for each other. */
const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 15_000 };

/** What's missing, plus anything the PDF couldn't print. */
const draftProblems = (
  draft: { billTo: string; lines: InvoiceLine[]; notes: string },
  business: BusinessProfile | null
): string[] => {
  const unprintable = unprintableProblem([draft, business]);
  return [...invoiceProblems(draft, business), ...(unprintable ? [unprintable] : [])];
};

/** Room to spare below the largest number the database column holds. */
export const MAX_TOTAL_CENTS = 10_000_000_00;

/** A request that can't be carried out, with a message for the screen. */
export class InvoiceError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly details?: unknown
  ) {
    super(message);
    this.name = 'InvoiceError';
  }
}

/** Runs a route's work, turning an InvoiceError into its response. */
export const withInvoiceErrors = async (work: () => Promise<Response>): Promise<Response> => {
  try {
    return await work();
  } catch (error) {
    if (error instanceof InvoiceError) {
      return jsonError(createApiError(error.code, error.message, error.details));
    }
    console.error('[invoices] Request failed', error);
    return jsonError(createApiError('INTERNAL', 'Something went wrong. Please try again.'));
  }
};

export const parseLines = (lines: Prisma.JsonValue): InvoiceLine[] =>
  z.array(InvoiceLineSchema).parse(lines);

/** Null until the details are complete in Settings. */
export const loadBusinessProfile = async (
  db: Prisma.TransactionClient = prisma
): Promise<BusinessProfile | null> => {
  const row = await db.businessProfile.findUnique({ where: { id: 'default' } });
  return BusinessProfileSchema.safeParse(row).data ?? null;
};

const viewInclude = {
  contract: {
    select: {
      id: true,
      status: true,
      clientName: true,
      depositCents: true,
      invoices: {
        where: { kind: { in: ['DEPOSIT', 'BALANCE'] }, status: { not: 'VOID' } },
        select: { id: true, kind: true, status: true, number: true, totalCents: true, lines: true }
      }
    }
  }
} satisfies Prisma.InvoiceInclude;

type InvoiceRow = Prisma.InvoiceGetPayload<{ include: typeof viewInclude }>;

const warningsFor = (invoice: InvoiceRow, lines: InvoiceLine[]): InvoiceWarning[] => {
  const { contract } = invoice;
  if (!contract) return [];
  const other = (kind: InvoiceKind) => {
    const found = contract.invoices.find((i) => i.kind === kind && i.id !== invoice.id);
    return found ? { ...found, lines: parseLines(found.lines) } : null;
  };
  return invoiceWarnings({
    invoice: { kind: invoice.kind, status: invoice.status, lines },
    contract: { void: contract.status === 'VOID', depositCents: contract.depositCents },
    deposit: other('DEPOSIT'),
    balance: other('BALANCE')
  });
};

/** An invoice as the screens and the API see it: plain JSON, with dates as YYYY-MM-DD. */
export type InvoiceView = {
  id: string;
  contract: { id: string; clientName: string } | null;
  kind: InvoiceRow['kind'];
  status: InvoiceRow['status'];
  number: string | null;
  clientName: string;
  billTo: string;
  lines: InvoiceLine[];
  totalCents: number;
  notes: string;
  dueOn: string | null;
  issuedOn: string | null;
  paidOn: string | null;
  paymentMethod: InvoiceRow['paymentMethod'];
  /** What the client received. Null for a draft. */
  document: InvoiceDocument | null;
  /** Send back as `expectedUpdatedAt` to refuse a change based on an old copy. */
  updatedAt: string;
  /** What a draft still needs before it can be issued. */
  problems: string[];
  warnings: InvoiceWarning[];
};

export const loadInvoice = async (id: string): Promise<InvoiceView | null> => {
  const [invoice, business] = await Promise.all([
    prisma.invoice.findUnique({ where: { id }, include: viewInclude }),
    loadBusinessProfile()
  ]);
  if (!invoice) return null;

  const lines = parseLines(invoice.lines);
  return {
    id: invoice.id,
    contract: invoice.contract && {
      id: invoice.contract.id,
      clientName: invoice.contract.clientName
    },
    kind: invoice.kind,
    status: invoice.status,
    number: invoice.number,
    clientName: invoice.clientName,
    billTo: invoice.billTo,
    lines,
    totalCents: invoice.totalCents,
    notes: invoice.notes,
    dueOn: fromDbDate(invoice.dueOn),
    issuedOn: fromDbDate(invoice.issuedOn),
    paidOn: fromDbDate(invoice.paidOn),
    paymentMethod: invoice.paymentMethod,
    document: invoice.document ? InvoiceDocumentSchema.parse(invoice.document) : null,
    updatedAt: invoice.updatedAt.toISOString(),
    problems:
      invoice.status === 'DRAFT'
        ? draftProblems({ billTo: invoice.billTo, lines, notes: invoice.notes }, business)
        : [],
    warnings: warningsFor(invoice, lines)
  };
};

export const loadInvoiceOrThrow = async (id: string): Promise<InvoiceView> => {
  const invoice = await loadInvoice(id);
  if (!invoice) throw new InvoiceError('NOT_FOUND', 'Invoice not found.');
  return invoice;
};

/** Why a guarded update matched nothing. */
export const refusal = async (id: string, message: string): Promise<InvoiceError> => {
  const current = await prisma.invoice.findUnique({ where: { id }, select: { id: true } });
  return current
    ? new InvoiceError('CONFLICT', message)
    : new InvoiceError('NOT_FOUND', 'Invoice not found.');
};

export const createBlankInvoice = async (): Promise<string> =>
  (await prisma.invoice.create({ data: { lines: [] }, select: { id: true } })).id;

export const duplicateInvoice = async (sourceId: string): Promise<string> => {
  const source = await prisma.invoice.findUnique({ where: { id: sourceId } });
  if (!source) throw new InvoiceError('NOT_FOUND', 'Invoice not found.');

  const lines = parseLines(source.lines);
  const copy = await prisma.invoice.create({
    data: {
      kind: 'OTHER',
      contractId: source.contractId,
      clientName: source.clientName,
      billTo: source.billTo,
      lines,
      totalCents: invoiceTotalCents(lines),
      notes: source.notes
    },
    select: { id: true }
  });
  return copy.id;
};

/**
 * A draft for a contract's deposit or balance.
 *
 * The balance only takes off a deposit that was invoiced and is marked paid. Otherwise it charges
 * the full amount, and `invoiceWarnings` says so for as long as it's true.
 */
export const createInvoiceFromContract = async (options: {
  contractId: string;
  kind: 'DEPOSIT' | 'BALANCE';
  extraImages: number;
}): Promise<string> => {
  const { contractId, kind, extraImages } = options;

  return prisma.$transaction(async (tx) => {
    // Holding the contract's row makes a double click wait here, then find the first invoice.
    await tx.$queryRaw`SELECT "id" FROM "Contract" WHERE "id" = ${contractId} FOR UPDATE`;

    const contract = await tx.contract.findUnique({
      where: { id: contractId },
      include: {
        invoices: { where: { kind: { in: ['DEPOSIT', 'BALANCE'] }, status: { not: 'VOID' } } }
      }
    });
    if (!contract) throw new InvoiceError('NOT_FOUND', 'Contract not found.');
    if (contract.status !== 'SENT' && contract.status !== 'SIGNED') {
      throw new InvoiceError(
        'CONFLICT',
        contract.status === 'DRAFT'
          ? 'Mark the contract as sent before invoicing it.'
          : 'This contract has been voided, so it can’t be invoiced.'
      );
    }

    const details = ContractDetailsSchema.parse(contract.details);
    if (details.clauses.gifted) {
      throw new InvoiceError(
        'CONFLICT',
        'This is a gifted session, so there’s nothing to invoice.'
      );
    }
    if (kind === 'DEPOSIT' && contractTotals(details).depositCents === 0) {
      throw new InvoiceError('CONFLICT', 'This contract has no deposit.');
    }
    if (extraImages > 0 && kind === 'DEPOSIT') {
      throw new InvoiceError('VALIDATION_ERROR', 'Extra images go on the balance invoice.');
    }
    if (extraImages > 0 && details.jobType === 'AS_IT_UNFOLDS') {
      throw new InvoiceError('VALIDATION_ERROR', 'Extra images aren’t offered for event coverage.');
    }

    const existing = contract.invoices.find((invoice) => invoice.kind === kind);
    if (existing) {
      throw new InvoiceError(
        'CONFLICT',
        `This contract already has a ${kind.toLowerCase()} invoice (${existing.number ?? 'a draft'}). ${
          existing.status === 'DRAFT' ? 'Delete' : 'Void'
        } it first to make a new one.`,
        { invoiceId: existing.id }
      );
    }

    const paidDeposit = contract.invoices.find((i) => i.kind === 'DEPOSIT' && i.status === 'PAID');
    const lines =
      kind === 'DEPOSIT'
        ? depositInvoiceLines(details)
        : balanceInvoiceLines(details, {
            extraImages,
            depositCents: paidDeposit?.totalCents ?? 0
          });

    const invoice = await tx.invoice.create({
      data: {
        contractId,
        kind,
        clientName: details.clientName,
        billTo: billToFromContract(details),
        lines,
        totalCents: invoiceTotalCents(lines)
      },
      select: { id: true }
    });
    return invoice.id;
  }, TRANSACTION_OPTIONS);
};

const isUniqueClash = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';

/**
 * Gives a draft its number and freezes what the client receives, all in one transaction: if any
 * of it fails, the counter goes back too, so no number is skipped.
 */
export const issueInvoice = async (options: {
  id: string;
  issuedOn: string;
  expectedUpdatedAt?: string;
}): Promise<void> => {
  const { id, issuedOn, expectedUpdatedAt } = options;
  const year = yearOf(issuedOn);
  let number = '';

  try {
    await prisma.$transaction(async (tx) => {
      const [invoice, business] = [
        await tx.invoice.findUnique({ where: { id } }),
        await loadBusinessProfile(tx)
      ];
      if (!invoice) throw new InvoiceError('NOT_FOUND', 'Invoice not found.');
      if (invoice.status !== 'DRAFT') {
        throw new InvoiceError('CONFLICT', 'This invoice has already been issued.');
      }
      if (expectedUpdatedAt && invoice.updatedAt.toISOString() !== expectedUpdatedAt) {
        throw new InvoiceError('CONFLICT', CHANGED_ELSEWHERE);
      }

      const lines = parseLines(invoice.lines);
      const problems = draftProblems(
        { billTo: invoice.billTo, lines, notes: invoice.notes },
        business
      );
      if (problems.length > 0 || !business) {
        throw new InvoiceError(
          'VALIDATION_ERROR',
          `Still needed: ${problems.map((p) => p.replace(/\.$/, '')).join('; ')}.`,
          {
            problems
          }
        );
      }

      // One statement (INSERT ... ON CONFLICT), so two invoices can't read the same value. The
      // second waits for the first to finish.
      const counter = await tx.invoiceCounter.upsert({
        where: { year },
        create: { year, lastSequence: 1 },
        update: { lastSequence: { increment: 1 } }
      });
      number = formatInvoiceNumber(year, counter.lastSequence);

      const document: InvoiceDocument = {
        number,
        issuedOn,
        dueOn: fromDbDate(invoice.dueOn),
        from: business,
        billTo: invoice.billTo,
        lines,
        notes: invoice.notes
      };
      const { count } = await tx.invoice.updateMany({
        where: { id, status: 'DRAFT', updatedAt: invoice.updatedAt },
        data: {
          status: 'ISSUED',
          number,
          issuedOn: toDbDate(issuedOn),
          totalCents: invoiceTotalCents(lines),
          document
        }
      });
      if (count !== 1) throw new InvoiceError('CONFLICT', CHANGED_ELSEWHERE);
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (isUniqueClash(error)) {
      throw new InvoiceError(
        'CONFLICT',
        `Nothing was issued: ${number || 'the next number'} is already used by another invoice. Check the last number used for ${year} in Settings, then try again.`
      );
    }
    throw error;
  }
};

export const CHANGED_ELSEWHERE =
  'This invoice changed since you opened it, maybe in another tab. Reload to see the latest.';
