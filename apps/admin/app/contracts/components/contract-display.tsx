import type { ContractDetails, ContractStatus } from '@repo/core/documents/contract';

const statusStyles: Record<ContractStatus, string> = {
  DRAFT: 'bg-amber-50 text-amber-700 border-amber-200',
  SENT: 'bg-blue-50 text-blue-700 border-blue-200',
  SIGNED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  VOID: 'bg-slate-50 text-slate-500 border-slate-200'
};

/** "Draft" from "DRAFT". */
export const titleCase = (value: string) => value.charAt(0) + value.slice(1).toLowerCase();

export const ContractStatusBadge = ({ status }: { status: ContractStatus }) => (
  <span className={`rounded border px-2 py-0.5 text-xs font-medium ${statusStyles[status]}`}>
    {titleCase(status)}
  </span>
);

export const contractName = (details: Pick<ContractDetails, 'clientName'>) =>
  details.clientName || 'Unnamed client';

export const contractPdfUrl = (
  contractId: string,
  options: { part?: 'consent' | 'guest' | 'sign' | 'release'; download?: boolean } = {}
) => {
  const params = new URLSearchParams();
  if (options.part) params.set('part', options.part);
  if (options.download) params.set('download', '1');
  const query = params.toString();
  return `/api/contracts/${contractId}/pdf${query ? `?${query}` : ''}`;
};

export const primaryButton =
  'rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50';
export const secondaryButton =
  'rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50';
export const dangerButton =
  'rounded-md border border-rose-200 bg-white px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:opacity-50';
export const textLink =
  'rounded text-indigo-600 hover:text-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';

/** Download links for the contract and whichever extra forms its sections need. */
export const ContractDownloads = ({
  contractId,
  clauses
}: {
  contractId: string;
  clauses: ContractDetails['clauses'];
}) => (
  <ul className="flex flex-wrap gap-2">
    <li>
      <a
        href={contractPdfUrl(contractId, { download: true })}
        className={`block ${secondaryButton}`}
      >
        Download PDF
      </a>
    </li>
    {clauses.participants && (
      <>
        <li>
          <a
            href={contractPdfUrl(contractId, { part: 'guest', download: true })}
            className={`block ${secondaryButton}`}
          >
            Guest consent form
          </a>
        </li>
        <li>
          <a
            href={contractPdfUrl(contractId, { part: 'sign', download: true })}
            className={`block ${secondaryButton}`}
          >
            Venue sign
          </a>
        </li>
      </>
    )}
    {(clauses.participants || clauses.minorsEvent) && (
      <li>
        <a
          href={contractPdfUrl(contractId, { part: 'consent', download: true })}
          className={`block ${secondaryButton}`}
        >
          Parent consent form
        </a>
      </li>
    )}
    {clauses.passionProjects && (
      <li>
        <a
          href={contractPdfUrl(contractId, { part: 'release', download: true })}
          className={`block ${secondaryButton}`}
        >
          Feature release form
        </a>
      </li>
    )}
  </ul>
);
