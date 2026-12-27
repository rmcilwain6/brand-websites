import {
  type ContractDetails,
  createApiError,
  emptyContractDetails,
  jsonError,
  jsonOk,
  normalizeVoucherCode,
  parseJson,
  todayInBC
} from '@repo/core';
import { prisma } from '@repo/db';
import { z } from 'zod';

import { requireAdminSession } from '../../lib/auth';
import {
  contractBookingInclude,
  contractDetailsFromBooking
} from '../../lib/contract-from-booking';
import { contractDetailsColumns, readContractDetails } from '../../lib/contracts';

const ContractCreateSchema = z
  .object({ bookingId: z.string().min(1), duplicateOf: z.string().min(1) })
  .partial()
  .strict()
  .refine((body) => !(body.bookingId && body.duplicateOf), {
    message: 'Send bookingId or duplicateOf, not both.'
  });

type NewContract = { details: ContractDetails; bookingRequestId: string | null };

const fromBooking = async (id: string): Promise<NewContract | null> => {
  const booking = await prisma.bookingRequest.findUnique({
    where: { id },
    include: contractBookingInclude
  });
  if (!booking) return null;

  const code = booking.voucherCodeEntered && normalizeVoucherCode(booking.voucherCodeEntered);
  const enteredVoucher = code ? await prisma.voucher.findUnique({ where: { code } }) : null;
  return {
    details: contractDetailsFromBooking(booking, enteredVoucher, new Date()),
    bookingRequestId: booking.id
  };
};

/** Copies a contract in any status. The copy keeps its booking and gets today's date. */
const fromContract = async (id: string): Promise<NewContract | null> => {
  const source = await prisma.contract.findUnique({
    where: { id },
    select: { details: true, bookingRequestId: true }
  });
  return (
    source && {
      details: { ...readContractDetails(source.details), agreementDate: todayInBC() },
      bookingRequestId: source.bookingRequestId
    }
  );
};

/** Creates a draft: blank, from a booking, or as a copy of another contract. */
export const POST = async (req: Request): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  const result = await parseJson(req, ContractCreateSchema);
  if (!result.ok) return jsonError(result.error);
  const { bookingId, duplicateOf } = result.data;

  const draft = bookingId
    ? await fromBooking(bookingId)
    : duplicateOf
      ? await fromContract(duplicateOf)
      : {
          details: { ...emptyContractDetails(), agreementDate: todayInBC() },
          bookingRequestId: null
        };
  if (!draft) {
    return jsonError(
      createApiError('NOT_FOUND', bookingId ? 'Booking not found.' : 'Contract not found.')
    );
  }

  const contract = await prisma.contract.create({
    data: {
      ...contractDetailsColumns(draft.details),
      bookingRequestId: draft.bookingRequestId
    }
  });
  return jsonOk(contract, { status: 201 });
};
