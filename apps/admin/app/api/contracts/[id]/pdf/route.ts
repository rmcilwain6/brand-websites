import {
  buildContractDocument,
  buildFeatureReleaseDocument,
  buildParentConsentDocument,
  type BusinessProfile,
  BusinessProfileSchema,
  ContractDetailsSchema,
  createApiError,
  type DocumentModel,
  DocumentModelSchema,
  jsonError
} from '@repo/core';
import { prisma } from '@repo/db';

import { requireAdminSession } from '../../../../lib/auth';
import {
  businessForDraft,
  pdfFilename,
  pdfResponse,
  renderDocumentPdf
} from '../../../../lib/documents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const notFound = (message: string) => jsonError(createApiError('NOT_FOUND', message));
const unreadable = () =>
  jsonError(createApiError('INTERNAL', "This contract's saved copy can't be read."));

/** The agreement, or an extra with ?part=consent or ?part=release. ?download=1 saves it. */
export const GET = async (
  req: Request,
  { params }: { params: { id: string } }
): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  const part = new URL(req.url).searchParams.get('part');
  if (part !== null && part !== 'consent' && part !== 'release') {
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

  if (part === 'consent' && !details.clauses.minorsEvent) {
    return notFound('This contract has no consent form.');
  }
  if (part === 'release' && !details.clauses.passionProjects) {
    return notFound('This contract has no release.');
  }

  // Once sent, only the stored copies count, whatever the wording or Settings say now.
  const frozen = contract.document !== null;
  let model: DocumentModel;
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
    const build = {
      agreement: buildContractDocument,
      consent: buildParentConsentDocument,
      release: buildFeatureReleaseDocument
    }[part ?? 'agreement'];
    model = build(details, business);
  }

  const isVoid = contract.status === 'VOID';
  const pdf = await renderDocumentPdf(model, { draft: !frozen, void: isVoid });
  const about = part === 'consent' ? details.event.name : details.clientName;
  return pdfResponse(
    req,
    pdf,
    pdfFilename(model.title, about, isVoid ? 'VOID' : !frozen && 'DRAFT')
  );
};
