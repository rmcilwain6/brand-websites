import { CONTRACT_STATUSES, formatCents, formatDateOnly, JOB_TYPE_LABELS } from '@repo/core';
import { prisma } from '@repo/db';
import Link from 'next/link';

import { readContractDetails } from '../lib/contracts';
import { requireAdminPage } from '../lib/require-admin-page';
import { contractName, ContractStatusBadge, titleCase } from './components/contract-display';
import CreateContractButton from './components/CreateContractButton';

export const dynamic = 'force-dynamic';

const chip = (active: boolean) =>
  `rounded-md border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
    active
      ? 'border-indigo-600 bg-indigo-600 text-white'
      : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
  }`;

const ContractsPage = async ({ searchParams }: { searchParams: { status?: string } }) => {
  requireAdminPage();

  const status = CONTRACT_STATUSES.find((s) => s === searchParams.status);
  const contracts = await prisma.contract.findMany({
    where: { status },
    orderBy: { createdAt: 'desc' },
    select: { id: true, status: true, totalCents: true, details: true }
  });

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Contracts</h1>
          <p className="mt-1 text-sm text-slate-500">
            {contracts.length} {contracts.length === 1 ? 'contract' : 'contracts'}
            {status ? ` ${status === 'DRAFT' ? 'in draft' : `marked ${status.toLowerCase()}`}` : ''}
          </p>
        </div>
        <CreateContractButton label="New contract" primary />
      </header>

      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        <Link
          href="/contracts"
          aria-current={!status ? 'page' : undefined}
          className={chip(!status)}
        >
          All
        </Link>
        {CONTRACT_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/contracts?status=${s}`}
            aria-current={status === s ? 'page' : undefined}
            className={chip(status === s)}
          >
            {titleCase(s)}
          </Link>
        ))}
      </nav>

      <div className="rounded-lg border border-slate-200 bg-white">
        {contracts.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500">
            {status
              ? 'No contracts with this status.'
              : 'No contracts yet. Start one here, or from a booking to have it filled in.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {contracts.map((contract) => {
              const details = readContractDetails(contract.details);
              return (
                <li key={contract.id}>
                  <Link
                    href={`/contracts/${contract.id}`}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-4 text-sm hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-600 sm:px-6 md:grid-cols-[minmax(0,1.5fr)_10rem_minmax(0,1fr)_6rem_4.5rem]"
                  >
                    <span className="truncate font-semibold text-slate-900">
                      {contractName(details)}
                    </span>
                    <span className="justify-self-end md:order-last">
                      <ContractStatusBadge status={contract.status} />
                    </span>
                    <span className="text-slate-600">
                      {details.sessionDate ? formatDateOnly(details.sessionDate) : 'No date'}
                    </span>
                    <span className="justify-self-end tabular-nums text-slate-800 md:order-3">
                      {details.clauses.gifted ? 'Gifted' : formatCents(contract.totalCents)}
                    </span>
                    <span className="col-span-2 truncate text-slate-500 md:order-2 md:col-span-1">
                      {JOB_TYPE_LABELS[details.jobType]}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

export default ContractsPage;
