'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useToast } from '../../components/Toaster';
import { invoiceRequest } from './invoice-api';
import { primaryButton, secondaryButton } from './invoice-display';

/** Starts a blank draft, or a copy of `duplicateOf`, and opens it. */
const NewInvoiceButton = ({ duplicateOf }: { duplicateOf?: string }) => {
  const router = useRouter();
  const { addToast } = useToast();
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      const invoice = await invoiceRequest('', 'POST', duplicateOf ? { duplicateOf } : {});
      router.push(`/invoices/${invoice.id}`);
      router.refresh();
    } catch (error) {
      addToast(error instanceof Error ? error.message : 'Unable to create the invoice.', 'error');
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={create}
      disabled={busy}
      className={`shrink-0 ${duplicateOf ? secondaryButton : primaryButton}`}
    >
      {busy ? 'Creating…' : duplicateOf ? 'Duplicate' : 'New invoice'}
    </button>
  );
};

export default NewInvoiceButton;
