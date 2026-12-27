'use client';

import type { InvoiceKind } from '@repo/core/documents/invoice';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';

import { useToast } from '../../components/Toaster';
import { errorMessage, requestJson } from '../../lib/client-request';
import { parseCount } from '../../lib/parse-amount';
import { secondaryButton } from './contract-display';
import { inputCls } from './fields';

/** Starts a deposit or balance invoice for a contract and opens it. */
const InvoiceButtons = ({
  contractId,
  hasDeposit,
  offersExtraImages
}: {
  contractId: string;
  hasDeposit: boolean;
  offersExtraImages: boolean;
}) => {
  const router = useRouter();
  const { addToast } = useToast();
  const extraId = useId();
  const [extra, setExtra] = useState('0');
  const [busy, setBusy] = useState(false);

  const create = async (kind: InvoiceKind) => {
    const extraImages =
      kind === 'BALANCE' && offersExtraImages ? parseCount(extra || '0', 1000) : 0;
    if (extraImages === null) {
      addToast('Enter the extra images as a whole number.', 'error');
      return;
    }
    setBusy(true);
    try {
      const { id } = await requestJson<{ id: string }>('/api/invoices', 'POST', {
        contractId,
        kind,
        extraImages
      });
      router.push(`/invoices/${id}`);
    } catch (error) {
      addToast(errorMessage(error), 'error');
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-end gap-3">
      {hasDeposit && (
        <button
          type="button"
          onClick={() => create('DEPOSIT')}
          disabled={busy}
          className={secondaryButton}
        >
          Create deposit invoice
        </button>
      )}
      <div className="flex flex-wrap items-end gap-2">
        {offersExtraImages && (
          <div className="flex w-28 flex-col gap-1">
            <label htmlFor={extraId} className="text-xs font-medium text-slate-600">
              Extra images
            </label>
            <input
              id={extraId}
              inputMode="numeric"
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              className={inputCls}
            />
          </div>
        )}
        <button
          type="button"
          onClick={() => create('BALANCE')}
          disabled={busy}
          className={secondaryButton}
        >
          Create balance invoice
        </button>
      </div>
    </div>
  );
};

export default InvoiceButtons;
