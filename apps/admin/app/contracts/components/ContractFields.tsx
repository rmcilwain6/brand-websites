'use client';

import {
  type ContractDetails,
  contractTotals,
  JOB_TYPE_LABELS,
  JOB_TYPES,
  type JobType,
  type PriceLine
} from '@repo/core/documents/contract';
import { standardDeliverables, standardPaymentTerms } from '@repo/core/documents/contract-wording';
import { formatCents } from '@repo/core/documents/money';
import { useId, useRef, useState } from 'react';

import { dollarsForInput, parseCount, parseDollars } from '../../lib/parse-amount';
import { clausesForJobType } from './contract-client';
import { secondaryButton } from './contract-display';
import {
  CheckboxField,
  FieldRow,
  inputCls,
  ParsedField,
  Section,
  TextField,
  WordingField
} from './fields';

const MAX_PRICE_LINES = 20;
const MAX_IMAGES = 5000;

type Props = {
  details: ContractDetails;
  /** As the contract will name it. */
  businessName: string;
  onChange: (update: (current: ContractDetails) => ContractDetails) => void;
  onInvalid: (id: string, invalid: boolean) => void;
};

/** Every field of a draft contract, in the order they appear in the document. */
const ContractFields = ({ details, businessName, onChange, onInvalid }: Props) => {
  const { clauses, feature, event } = details;
  const jobTypeId = useId();
  const isEvent = details.jobType === 'AS_IT_UNFOLDS';

  const set = <K extends keyof ContractDetails>(key: K) => {
    return (value: ContractDetails[K]) => onChange((d) => ({ ...d, [key]: value }));
  };
  const setClause = (key: keyof ContractDetails['clauses']) => (value: boolean) =>
    onChange((d) => ({ ...d, clauses: { ...d.clauses, [key]: value } }));
  const setFeature = (part: Partial<ContractDetails['feature']>) =>
    onChange((d) => ({ ...d, feature: { ...d.feature, ...part } }));
  const setEvent = (part: Partial<ContractDetails['event']>) =>
    onChange((d) => ({ ...d, event: { ...d.event, ...part } }));

  const money = {
    parse: (text: string) => {
      const cents = parseDollars(text);
      return cents === null ? null : { value: cents };
    },
    format: dollarsForInput,
    error: 'Enter an amount like 7, 7.50 or 1,000.',
    prefix: '$',
    onInvalid
  };

  return (
    <div className="flex flex-col gap-6">
      <Section title="Client">
        <FieldRow>
          <TextField
            label="Client name"
            value={details.clientName}
            onChange={set('clientName')}
            maxLength={200}
          />
          <TextField
            label="Business name (optional)"
            value={details.clientBusinessName}
            onChange={set('clientBusinessName')}
            maxLength={200}
          />
          <TextField
            label="Email"
            type="email"
            value={details.clientEmail}
            onChange={set('clientEmail')}
            maxLength={200}
          />
          <TextField
            label="Phone (optional)"
            type="tel"
            value={details.clientPhone}
            onChange={set('clientPhone')}
            maxLength={50}
          />
        </FieldRow>
      </Section>

      <Section title="Session">
        <FieldRow>
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor={jobTypeId} className="text-sm font-medium text-slate-700">
              Type
            </label>
            <select
              id={jobTypeId}
              value={details.jobType}
              onChange={(e) => {
                const jobType = e.target.value as JobType;
                onChange((d) => ({
                  ...d,
                  jobType,
                  clauses: clausesForJobType(d.clauses, jobType)
                }));
              }}
              className={inputCls}
            >
              {JOB_TYPES.map((type) => (
                <option key={type} value={type}>
                  {JOB_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>
          <TextField
            label="Agreement date"
            type="date"
            value={details.agreementDate}
            onChange={set('agreementDate')}
          />
          <TextField
            label="Session date"
            type="date"
            value={details.sessionDate}
            onChange={set('sessionDate')}
          />
          <TextField
            label="Time"
            value={details.sessionTime}
            onChange={set('sessionTime')}
            maxLength={100}
            placeholder="11:00 am"
          />
          <TextField
            label="Location"
            value={details.location}
            onChange={set('location')}
            maxLength={300}
          />
          <TextField
            label="Duration"
            value={details.duration}
            onChange={set('duration')}
            maxLength={100}
            placeholder="45 minutes"
          />
        </FieldRow>
        <TextField
          label="Purpose"
          value={details.purpose}
          onChange={set('purpose')}
          maxLength={1000}
          rows={2}
          hint="What the photos are for. The client may use them for anything directly related to this."
        />
        <FieldRow>
          <ParsedField<number | null>
            label={isEvent ? 'Estimated number of images' : 'Images included'}
            value={details.imageCount}
            onChange={set('imageCount')}
            onInvalid={onInvalid}
            parse={(text) => {
              if (!text.trim()) return { value: null };
              const count = parseCount(text, MAX_IMAGES);
              return count === null ? null : { value: count };
            }}
            format={(count) => (count === null ? '' : String(count))}
            error={`Enter a whole number up to ${MAX_IMAGES}.`}
          />
          {!isEvent && (
            <ParsedField
              {...money}
              label="Price per extra image"
              value={details.extraImageCents}
              onChange={set('extraImageCents')}
            />
          )}
        </FieldRow>
      </Section>

      <Section title="Deliverables">
        <WordingField
          label="Deliverables wording"
          standard={standardDeliverables(details, businessName)}
          value={details.customDeliverables}
          onChange={set('customDeliverables')}
        />
      </Section>

      <Section title="Prices">
        <CheckboxField
          label="Gifted session"
          hint="No fee at all. Any prices you’ve entered are kept but not used."
          checked={clauses.gifted}
          onChange={setClause('gifted')}
        />
        {!clauses.gifted && (
          <>
            <PriceLines
              lines={details.priceLines}
              onChange={(update) => onChange((d) => ({ ...d, priceLines: update(d.priceLines) }))}
              money={money}
            />
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-slate-700">
                Discount (optional)
              </legend>
              <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2">
                <div>
                  <input
                    aria-label="Discount name"
                    placeholder="Voucher or reason"
                    value={details.discount.label}
                    maxLength={200}
                    onChange={(e) => {
                      const label = e.target.value;
                      onChange((d) => ({ ...d, discount: { ...d.discount, label } }));
                    }}
                    className={inputCls}
                  />
                </div>
                <ParsedField
                  {...money}
                  label="Discount amount"
                  hideLabel
                  value={details.discount.amountCents}
                  onChange={(amountCents) =>
                    onChange((d) => ({ ...d, discount: { ...d.discount, amountCents } }))
                  }
                />
              </div>
            </fieldset>
            <CheckboxField
              label="Ask for a deposit"
              hint="Off: the full amount is due before the gallery is delivered."
              checked={clauses.deposit}
              onChange={setClause('deposit')}
            />
            {clauses.deposit && (
              <ParsedField<number | null>
                label="Deposit amount (blank for half the total)"
                value={details.customDepositCents}
                onChange={set('customDepositCents')}
                onInvalid={onInvalid}
                parse={(text) => (text.trim() ? money.parse(text) : { value: null })}
                format={(cents) => (cents === null ? '' : dollarsForInput(cents))}
                error={money.error}
                prefix="$"
              />
            )}
            <WordingField
              label="Payment terms"
              standard={standardPaymentTerms(details)}
              value={details.customPaymentTerms}
              onChange={set('customPaymentTerms')}
            />
          </>
        )}
        <Totals details={details} />
      </Section>

      <Section title="Sections" description="Switch parts of the agreement on or off.">
        <CheckboxField
          label="Business use"
          hint="Lets the client resize images and add text or a logo."
          checked={clauses.businessUse}
          onChange={setClause('businessUse')}
        />
        <CheckboxField
          label="AI use restriction"
          hint="Images can’t be put through generative AI tools."
          checked={clauses.aiRestriction}
          onChange={setClause('aiRestriction')}
        />
        <CheckboxField
          label="Guests and other participants"
          hint="For guests, staff or children. The client initials beside the heading. Adds consent forms and a venue sign to download."
          checked={clauses.participants}
          onChange={setClause('participants')}
        />
        <CheckboxField
          label="People under 19 at an event"
          hint="The organizer has to collect signed parent consent forms."
          checked={clauses.minorsEvent}
          onChange={setClause('minorsEvent')}
        />
        <CheckboxField
          label="Passion Projects feature"
          hint="Adds the interview and feature section. For people 19 and older."
          checked={clauses.passionProjects}
          onChange={setClause('passionProjects')}
        />
      </Section>

      {clauses.passionProjects && (
        <Section title="Passion Projects details">
          <TextField
            label="Edition"
            value={feature.edition}
            onChange={(edition) => setFeature({ edition })}
            maxLength={100}
          />
          <TextField
            label="Name to show in the feature"
            value={feature.nameAsShown}
            onChange={(nameAsShown) => setFeature({ nameAsShown })}
            maxLength={200}
          />
          <TextField
            label="Links to include"
            value={feature.links}
            onChange={(links) => setFeature({ links })}
            maxLength={500}
            hint="Prints “None” if left blank."
          />
          <TextField
            label="Topics or details to leave out"
            value={feature.leaveOut}
            onChange={(leaveOut) => setFeature({ leaveOut })}
            maxLength={1000}
            rows={2}
          />
          <TextField
            label="Other people to be featured"
            value={feature.others}
            onChange={(others) => setFeature({ others })}
            maxLength={500}
            hint="Each of them signs a release form."
          />
          <CheckboxField
            label="This feature is about a business"
            checked={feature.isBusiness}
            onChange={(isBusiness) => setFeature({ isBusiness })}
          />
        </Section>
      )}

      {(clauses.participants || clauses.minorsEvent) && (
        <Section
          title="Event details for forms"
          description="Used on the consent forms and venue sign. If the organizer or photo use is blank, the client and purpose are used."
        >
          <TextField
            label="Event name"
            value={event.name}
            onChange={(name) => setEvent({ name })}
            maxLength={200}
          />
          <TextField
            label="Organizer"
            value={event.organizer}
            onChange={(organizer) => setEvent({ organizer })}
            maxLength={200}
          />
          <TextField
            label="What the organizer will use the photos for"
            value={event.photoPurpose}
            onChange={(photoPurpose) => setEvent({ photoPurpose })}
            maxLength={300}
            placeholder="its website and newsletter"
          />
        </Section>
      )}

      <Section title="Special terms">
        <TextField
          label="Anything agreed that isn’t covered above (optional)"
          value={details.specialTerms}
          onChange={set('specialTerms')}
          maxLength={4000}
          rows={4}
        />
      </Section>
    </div>
  );
};

type MoneyProps = Pick<
  Parameters<typeof ParsedField<number>>[0],
  'parse' | 'format' | 'error' | 'prefix' | 'onInvalid'
>;

const PriceLines = ({
  lines,
  onChange,
  money
}: {
  lines: PriceLine[];
  onChange: (update: (lines: PriceLine[]) => PriceLine[]) => void;
  money: MoneyProps;
}) => {
  // Lines have no id of their own; these keep each row's typed text with it when one is removed.
  const nextKey = useRef(lines.length);
  const [keys, setKeys] = useState(() => lines.map((_, i) => i));
  const addButton = useRef<HTMLButtonElement>(null);

  const edit = (index: number, part: Partial<PriceLine>) =>
    onChange((all) => all.map((line, i) => (i === index ? { ...line, ...part } : line)));
  const add = () => {
    setKeys((all) => [...all, nextKey.current++]);
    onChange((all) => [...all, { label: '', amountCents: 0 }]);
  };
  const remove = (index: number) => {
    setKeys((all) => all.filter((_, i) => i !== index));
    onChange((all) => all.filter((_, i) => i !== index));
    addButton.current?.focus();
  };

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-slate-700">Session fee and add-ons</legend>
      {lines.length > 0 && (
        <ul className="mb-3 flex flex-col gap-2">
          {lines.map((line, i) => (
            <li
              key={keys[i]}
              className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-start gap-2 sm:grid-cols-[minmax(0,1fr)_7.5rem_auto]"
            >
              <input
                aria-label={`Price ${i + 1} name`}
                placeholder="Name"
                value={line.label}
                maxLength={200}
                onChange={(e) => edit(i, { label: e.target.value })}
                className={`${inputCls} col-span-2 sm:col-span-1`}
              />
              <ParsedField
                {...money}
                label={`Price ${i + 1} amount`}
                hideLabel
                value={line.amountCents}
                onChange={(amountCents) => edit(i, { amountCents })}
              />
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`Remove ${line.label || `price ${i + 1}`}`}
                className="justify-self-end rounded-md px-2 py-2 text-sm text-slate-500 hover:bg-slate-100 hover:text-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        ref={addButton}
        type="button"
        onClick={add}
        disabled={lines.length >= MAX_PRICE_LINES}
        className={secondaryButton}
      >
        Add a price
      </button>
    </fieldset>
  );
};

/** Subtotal down to balance, as the contract will show them. */
export const Totals = ({ details }: { details: ContractDetails }) => {
  if (details.clauses.gifted) {
    return <p className="rounded-md bg-slate-50 px-4 py-3 text-sm text-slate-700">No fee.</p>;
  }
  const t = contractTotals(details);
  const rows: [string, number][] = [
    ['Subtotal', t.subtotalCents],
    ...(t.discountCents > 0
      ? [[details.discount.label || 'Discount', -t.discountCents] as [string, number]]
      : []),
    ['Total', t.totalCents],
    ...(details.clauses.deposit
      ? ([
          ['Deposit', t.depositCents],
          ['Balance', t.balanceCents]
        ] as [string, number][])
      : [])
  ];
  return (
    <dl className="rounded-md bg-slate-50 px-4 py-3 text-sm">
      {rows.map(([label, cents], i) => (
        <div
          key={i}
          className={`flex justify-between gap-4 py-0.5 ${
            label === 'Total' ? 'font-semibold text-slate-900' : 'text-slate-600'
          }`}
        >
          <dt className="min-w-0 break-words">{label}</dt>
          <dd className="tabular-nums">{formatCents(cents)}</dd>
        </div>
      ))}
    </dl>
  );
};

export default ContractFields;
