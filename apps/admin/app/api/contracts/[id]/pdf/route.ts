import {
  buildContractDocument,
  buildFeatureReleaseDocument,
  buildGuestConsentDocument,
  buildParentConsentDocument,
  buildVenueSign,
  type BusinessProfile,
  BusinessProfileSchema,
  ContractDetailsSchema,
  createApiError,
  type DocumentModel,
  DocumentModelSchema,
  eventDetailsFrom,
  jsonError,
  type VenueSign
} from '@repo/core';
import { prisma } from '@repo/db';

import { requireAdminSession } from '../../../../lib/auth';
import {
  businessForDraft,
  pdfFilename,
  pdfResponse,
  renderDocumentPdf,
  renderSignPdf
} from '../../../../lib/documents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const notFound = (message: string) => jsonError(createApiError('NOT_FOUND', message));
const unreadable = () =>
  jsonError(createApiError('INTERNAL', "This contract's saved copy can't be read."));

const PARTS = ['consent', 'guest', 'sign', 'release'] as const;
type Part = (typeof PARTS)[number];
const isPart = (value: string): value is Part => (PARTS as readonly string[]).includes(value);

/** The agreement, or an extra named by ?part. ?download=1 saves it. */
export const GET = async (
  req: Request,
  { params }: { params: { id: string } }
): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  const part = new URL(req.url).searchParams.get('part');
  if (part !== null && !isPart(part)) {
    return notFound('There is no such document.');
  }

  const contract = await prisma.contract.findUnique({
    where: { id: params.id },
    select: { status: true, details: true, document: true, business: true }
  });
  if (!contract) return notFound('Contract not found.');

  const parsedDetails = ContractDetailsSchema.safeParse(contract.details);
  if (!parsedDetails.success) return unreadable();
  const details = parsedDetails.data;

  const { participants, minorsEvent } = details.clauses;
  if (part === 'consent' && !participants && !minorsEvent) {
    return notFound('This contract has no parent consent form.');
  }
  if ((part === 'guest' || part === 'sign') && !participants) {
    return notFound('This contract has no guest consent form or sign.');
  }
  if (part === 'release' && !details.clauses.passionProjects) {
    return notFound('This contract has no release.');
  }

  // Once sent, only the stored copies count, whatever the wording or Settings say now.
  const frozen = contract.document !== null;
  let model: DocumentModel | null = null;
  let sign: VenueSign | null = null;
  if (frozen && part === null) {
    const stored = DocumentModelSchema.safeParse(contract.document);
    if (!stored.success) return unreadable();
    model = stored.data;
  } else {
    let business: BusinessProfile;
    if (frozen) {
      const stored = BusinessProfileSchema.safeParse(contract.business);
      if (!stored.success) return unreadable();
      business = stored.data;
    } else {
      business = await businessForDraft();
    }
    const event = eventDetailsFrom(details);
    if (part === 'sign') sign = buildVenueSign(event, business);
    else if (part === 'guest') model = buildGuestConsentDocument(event, business);
    else if (part === 'consent') model = buildParentConsentDocument(event, business);
    else if (part === 'release') model = buildFeatureReleaseDocument(details, business);
    else model = buildContractDocument(details, business);
  }

  const isVoid = contract.status === 'VOID';
  const options = { draft: !frozen, void: isVoid };
  let pdf: Buffer;
  if (sign) pdf = await renderSignPdf(sign, options);
  else if (model) pdf = await renderDocumentPdf(model, options);
  else return unreadable();
  const forEvent = part === 'consent' || part === 'guest' || part === 'sign';
  const about = (forEvent && details.event.name) || details.clientName;
  return pdfResponse(
    req,
    pdf,
    pdfFilename(model?.title ?? 'Photography Sign', about, isVoid ? 'VOID' : !frozen && 'DRAFT')
  );
};
