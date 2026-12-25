'use client';

import { formatCents } from '@repo/core/documents/money';

import { focusRing, inputCls, secondaryButton, sectionTitle } from './invoice-display';
import { type LineInput, newLine, readLine } from './invoice-form';

type Props = {
  lines: LineInput[];
  onChange: (update: (lines: LineInput[]) => LineInput[]) => void;
  /** Null while an amount can't be read. */
  totalCents: number | null;
};

const columns = 'sm:grid-cols-[minmax(0,1fr)_4.5rem_7rem_6.5rem_2rem]';
const fieldLabel = 'block text-xs font-medium text-slate-500';

const LineEditor = ({ lines, onChange, totalCents }: Props) => {
  const setLine = (key: string, patch: Partial<LineInput>) =>
    onChange((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
      <h2 className={sectionTitle}>Lines</h2>
      <ul className="space-y-4">
        {lines.map((line, index) => {
          const read = readLine(line);
          const badQuantity = !read.blank && read.quantity === null;
          const badPrice = read.unitCents === null;
          const errorId = `line-${line.key}-error`;
          return (
            <li key={line.key} className="border-b border-slate-100 pb-4 sm:border-0 sm:pb-0">
              <div
                role="group"
                aria-label={`Line ${index + 1}`}
                className={`grid grid-cols-[4.5rem_1fr_auto] gap-3 ${columns}`}
              >
                <label className="col-span-3 space-y-1 sm:col-span-1">
                  <span className={fieldLabel}>Description</span>
                  <input
                    value={line.description}
                    maxLength={300}
                    onChange={(e) => setLine(line.key, { description: e.target.value })}
                    className={inputCls}
                  />
                </label>
                <label className="space-y-1">
                  <span className={fieldLabel}>Quantity</span>
                  <input
                    inputMode="numeric"
                    value={line.quantity}
                    onChange={(e) => setLine(line.key, { quantity: e.target.value })}
                    aria-invalid={badQuantity}
                    aria-describedby={badQuantity ? errorId : undefined}
                    className={inputCls}
                  />
                </label>
                <label className="space-y-1">
                  <span className={fieldLabel}>Price ($)</span>
                  {/* No inputMode: a phone's number pad has no minus sign. */}
                  <input
                    value={line.price}
                    onChange={(e) => setLine(line.key, { price: e.target.value })}
                    placeholder="0.00"
                    aria-invalid={badPrice}
                    aria-describedby={badPrice ? errorId : undefined}
                    className={`${inputCls} text-right`}
                  />
                </label>
                <p className="col-start-1 col-end-3 row-start-3 flex items-baseline gap-2 text-sm sm:col-auto sm:row-auto sm:block sm:space-y-1 sm:text-right">
                  <span className={fieldLabel}>Amount</span>
                  <span className="tabular-nums text-slate-800 sm:block sm:py-2">
                    {read.totalCents === null ? '–' : formatCents(read.totalCents)}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => onChange((current) => current.filter((l) => l.key !== line.key))}
                  aria-label={`Remove line ${index + 1}`}
                  className={`h-9 w-8 self-end rounded text-slate-500 hover:bg-red-50 hover:text-red-700 ${focusRing}`}
                >
                  ✕
                </button>
              </div>
              {(badQuantity || badPrice) && (
                <p id={errorId} className="mt-1 text-xs text-red-700">
                  {[
                    badQuantity && 'The quantity has to be a whole number from 1 to 1,000.',
                    badPrice && 'Enter the price as dollars, such as 7, 7.50 or 1,000.'
                  ]
                    .filter(Boolean)
                    .join(' ')}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onChange((current) => [...current, newLine()])}
          disabled={lines.length >= 50}
          className={secondaryButton}
        >
          Add line
        </button>
        <p className="text-base font-semibold text-slate-900">
          Total{' '}
          <span className="ml-3 tabular-nums">
            {totalCents === null ? '–' : formatCents(totalCents)}
          </span>
        </p>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        For a credit or discount, use a negative price, such as -50.
      </p>
    </section>
  );
};

export default LineEditor;
