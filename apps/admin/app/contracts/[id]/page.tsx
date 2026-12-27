import { prisma } from '@repo/db';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { loadBusinessProfile } from '../../lib/business-profile';
import { readContractDetails } from '../../lib/contracts';
import { requireAdminPage } from '../../lib/require-admin-page';
import { contractName, ContractStatusBadge, textLink } from '../components/contract-display';
import ContractBuilder from '../components/ContractBuilder';
import ContractInvoices from '../components/ContractInvoices';
import SentContract from '../components/SentContract';

export const dynamic = 'force-dynamic';

const ContractPage = async ({ params }: { params: { id: string } }) => {
  requireAdminPage();

  const contract = await prisma.contract.findUnique({
    where: { id: params.id },
    include: {
      invoices: {
        orderBy: { createdAt: 'asc' },
        select: { id: true, number: true, kind: true, status: true, totalCents: true }
      }
    }
  });
  if (!contract) notFound();

  const details = readContractDetails(contract.details);
  const { status } = contract;

  const header = (
    <header>
      <Link href="/contracts" className="text-sm text-slate-500 hover:text-slate-700">
        ← Back to contracts
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 break-words text-2xl font-semibold text-slate-900 sm:text-3xl">
          {contractName(details)}
        </h1>
        <ContractStatusBadge status={status} />
      </div>
      {contract.bookingRequestId && (
        <Link
          href={`/bookings/${contract.bookingRequestId}`}
          className={`mt-1 inline-block text-sm ${textLink}`}
        >
          View booking →
        </Link>
      )}
    </header>
  );

  if (status === 'DRAFT') {
    return (
      <ContractBuilder
        // Starts over with fresh details if this page is reloaded with a newer version.
        key={contract.updatedAt.toISOString()}
        contractId={contract.id}
        initialDetails={details}
        updatedAt={contract.updatedAt.toISOString()}
        business={await loadBusinessProfile()}
        header={header}
      />
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-16">
      {header}
      <SentContract contract={{ ...contract, status }} details={details} />
      <ContractInvoices contract={contract} details={details} invoices={contract.invoices} />
    </div>
  );
};

export default ContractPage;
