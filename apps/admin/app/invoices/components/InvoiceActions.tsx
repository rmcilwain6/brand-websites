'use client';

import {
  type InvoiceStatus,
  PAYMENT_METHODS,
  type PaymentMethod
} from '@repo/core/documents/invoice';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useToast } from '../../components/Toaster';
import { PAYMENT_METHOD_LABELS } from '../../lib/invoice-labels';
import { invoiceRequest } from './invoice-api';
import {
  dangerButton,
  inputCls,
  primaryButton,
  secondaryButton,
  sectionTitle
} from './invoice-display';
import Modal from './Modal';
import NewInvoiceButton from './NewInvoiceButton';

type Props = {
  id: string;
  number: string;
  status: InvoiceStatus;
  updatedAt: string;
  /** Today in BC. */
  today: string;
};

/** Everything that can still be done to an issued invoice. */
const InvoiceActions = ({ id, number, status, updatedAt, today }: Props) => {
  const router = useRouter();
  const { addToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<'paid' | 'void' | null>(null);
  const [paidOn, setPaidOn] = useState(today);
  const [method, setMethod] = useState<PaymentMethod>('E_TRANSFER');

  const change = async (body: object, success: string) => {
    setBusy(true);
    try {
      await invoiceRequest(`/${id}`, 'PATCH', { ...body, expectedUpdatedAt: updatedAt });
      addToast(success, 'success');
      setOpen(null);
    } catch (error) {
      addToast(error instanceof Error ? error.message : 'Unable to update the invoice.', 'error');
      setOpen(null);
    } finally {
      router.refresh();
      setBusy(false);
    }
  };

  return (
    <section>
      <h2 className={sectionTitle}>Actions</h2>
      <div className="flex flex-wrap gap-2">
        <a href={`/api/invoices/${id}/pdf?download=1`} className={secondaryButton}>
          Download PDF
        </a>
        {status === 'ISSUED' && (
          <button type="button" onClick={() => setOpen('paid')} className={primaryButton}>
            Mark as paid
          </button>
        )}
        {status === 'PAID' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => change({ status: 'ISSUED' }, `${number} is unpaid again.`)}
            className={secondaryButton}
          >
            Undo paid
          </button>
        )}
        <NewInvoiceButton duplicateOf={id} />
        {status === 'ISSUED' && (
          <button type="button" onClick={() => setOpen('void')} className={dangerButton}>
            Void
          </button>
        )}
      </div>

      {open === 'paid' && (
        <Modal title={`Mark ${number} as paid`} busy={busy} onClose={() => setOpen(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void change(
                { status: 'PAID', paidOn, paymentMethod: method },
                `${number} is marked as paid.`
              );
            }}
            className="mt-4 space-y-4"
          >
            <label className="block space-y-1 text-sm font-medium text-slate-700">
              <span>Date paid</span>
              <input
                type="date"
                required
                max={today}
                value={paidOn}
                onChange={(e) => setPaidOn(e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block space-y-1 text-sm font-medium text-slate-700">
              <span>Paid by</span>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className={inputCls}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpen(null)}
                className={secondaryButton}
              >
                Cancel
              </button>
              <button type="submit" disabled={busy} className={primaryButton}>
                {busy ? 'Saving…' : 'Mark as paid'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {open === 'void' && (
        <Modal title={`Void ${number}?`} busy={busy} onClose={() => setOpen(null)}>
          <p className="mt-3 text-sm text-slate-700">
            The client will no longer owe anything on it. It keeps its number, and this can’t be
            undone. Let the client know if you’ve already sent it.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setOpen(null)}
              className={secondaryButton}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => change({ status: 'VOID' }, `${number} is void.`)}
              className={dangerButton}
            >
              {busy ? 'Voiding…' : 'Void invoice'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
};

export default InvoiceActions;
