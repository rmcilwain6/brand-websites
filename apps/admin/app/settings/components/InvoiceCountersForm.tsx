'use client';

import { formatInvoiceNumber } from '@repo/core/documents/invoice';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';

import { useToast } from '../../components/Toaster';
import { secondaryButton } from '../../contracts/components/contract-display';
import { inputCls, Section } from '../../contracts/components/fields';
import { errorMessage, requestJson } from '../../lib/client-request';
import type { InvoiceCounterView } from '../../lib/invoice-counters';
import { parseCount } from '../../lib/parse-amount';

/** The last invoice number used in each year, for keeping up with invoices sent by hand. */
const InvoiceCountersForm = ({ counters }: { counters: InvoiceCounterView[] }) => (
  <Section
    title="Last invoice number used"
    description="If you send an invoice by hand, enter its number here so it isn’t used twice. The next invoice you issue gets the one after. Numbers start again at 001 each year."
  >
    <ul className="flex flex-col divide-y divide-slate-100">
      {counters.map((counter) => (
        <CounterRow key={counter.year} counter={counter} />
      ))}
    </ul>
  </Section>
);

const CounterRow = ({ counter }: { counter: InvoiceCounterView }) => {
  const router = useRouter();
  const { addToast } = useToast();
  const id = useId();
  const { year, highestIssued } = counter;
  const [text, setText] = useState(String(counter.lastSequence));
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  const value = parseCount(text, 99_999);
  const error =
    value === null
      ? 'Enter a whole number.'
      : value < highestIssued
        ? `${formatInvoiceNumber(year, highestIssued)} has already been used, so this can’t be lower than ${highestIssued}.`
        : serverError;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (error && error !== serverError) return;
    setSaving(true);
    setServerError('');
    try {
      await requestJson('/api/invoice-counters', 'PUT', { year, lastSequence: value });
      addToast(`Last ${year} invoice number saved.`, 'success');
      router.refresh();
    } catch (err) {
      setServerError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-3">
        <div className="flex w-32 flex-col gap-1.5">
          <label htmlFor={id} className="text-sm font-medium text-slate-700">
            {year}
          </label>
          <input
            id={id}
            inputMode="numeric"
            autoComplete="off"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setServerError('');
            }}
            aria-invalid={!!error}
            aria-describedby={`${id}-note`}
            className={inputCls}
          />
        </div>
        <button
          type="submit"
          disabled={saving || value === counter.lastSequence || (!!error && error !== serverError)}
          className={secondaryButton}
        >
          {saving ? 'Saving…' : 'Save'}
          <span className="sr-only"> {year}</span>
        </button>
        <p
          id={`${id}-note`}
          role={error ? 'alert' : undefined}
          className={`basis-full text-sm sm:basis-auto sm:pb-2 ${error ? 'text-rose-700' : 'text-slate-500'}`}
        >
          {error || `Next invoice: ${formatInvoiceNumber(year, (value ?? 0) + 1)}`}
        </p>
      </form>
    </li>
  );
};

export default InvoiceCountersForm;
