'use client';

import { type ReactNode, useEffect, useId, useRef, useState } from 'react';

/** Form controls for the contract builder. Each has a visible label and a focus ring. */

export const inputCls =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200';
const errorCls = 'border-rose-400 focus:border-rose-500 focus:ring-rose-200';
const labelCls = 'text-sm font-medium text-slate-700';

export const Section = ({
  title,
  description,
  children
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) => {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6"
    >
      <h2 id={id} className="text-base font-semibold text-slate-900">
        {title}
      </h2>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </section>
  );
};

export const FieldRow = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-4 sm:grid-cols-2">{children}</div>
);

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  type?: 'text' | 'email' | 'tel' | 'date';
  hint?: string;
  placeholder?: string;
  /** Shows a text area with this many rows. */
  rows?: number;
};

export const TextField = ({ label, value, onChange, hint, rows, ...rest }: TextFieldProps) => {
  const id = useId();
  const shared = {
    id,
    value,
    'aria-describedby': hint ? `${id}-hint` : undefined,
    className: inputCls
  };
  const { type = 'text', maxLength, placeholder } = rest;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      {rows ? (
        <textarea
          {...shared}
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          {...shared}
          type={type}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-slate-500">
          {hint}
        </p>
      )}
    </div>
  );
};

/** Contract wording that starts as standard text and can be rewritten for one contract. */
export const WordingField = ({
  label,
  standard,
  value,
  onChange
}: {
  label: string;
  /** Follows the other fields for as long as `value` is null. */
  standard: string;
  value: string | null;
  onChange: (value: string | null) => void;
}) => (
  <div className="flex flex-col items-start gap-2">
    <div className="w-full">
      <TextField
        label={label}
        value={value ?? standard}
        onChange={(text) => onChange(text === standard ? null : text)}
        maxLength={4000}
        rows={10}
        hint={
          value === null
            ? 'Standard wording. Edit it for this contract only. Leave a blank line between paragraphs, or start a line with “- ” for a bullet.'
            : 'Edited for this contract. It no longer follows the other fields, so check any numbers and dates in it.'
        }
      />
    </div>
    {value !== null && (
      <button
        type="button"
        onClick={() => onChange(null)}
        className="rounded text-sm text-indigo-600 hover:text-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        Go back to the standard wording
      </button>
    )}
  </div>
);

type ParsedFieldProps<T> = {
  label: string;
  value: T;
  onChange: (value: T) => void;
  /** Called when the text starts or stops being something that can be saved. */
  onInvalid: (id: string, invalid: boolean) => void;
  /** Null when the text isn't usable. */
  parse: (text: string) => { value: T } | null;
  format: (value: T) => string;
  error: string;
  prefix?: string;
  hideLabel?: boolean;
};

/**
 * An amount or count, kept as typed while it's being edited. The value only changes when the text
 * makes sense; until then the field shows an error and the contract can't be sent.
 */
export const ParsedField = <T,>({
  label,
  value,
  onChange,
  onInvalid,
  parse,
  format,
  error,
  prefix,
  hideLabel
}: ParsedFieldProps<T>) => {
  const id = useId();
  const [text, setText] = useState(format(value));
  const [invalid, setInvalid] = useState(false);
  const report = useRef(onInvalid);
  report.current = onInvalid;

  // A removed line can't leave its error behind.
  useEffect(() => () => report.current(id, false), [id]);

  const type = (next: string) => {
    setText(next);
    const parsed = parse(next);
    setInvalid(!parsed);
    onInvalid(id, !parsed);
    if (parsed) onChange(parsed.value);
  };

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : labelCls}>
        {label}
      </label>
      <div className="relative">
        {prefix && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-400"
          >
            {prefix}
          </span>
        )}
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={text}
          onChange={(e) => type(e.target.value)}
          onBlur={() => !invalid && setText(format(value))}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
          className={`${inputCls} ${prefix ? 'pl-7' : ''} ${invalid ? errorCls : ''}`}
        />
      </div>
      {invalid && (
        <p id={`${id}-error`} role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
};

export const CheckboxField = ({
  label,
  hint,
  checked,
  onChange
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) => {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-indigo-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      />
      <div>
        <label htmlFor={id} className={labelCls}>
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="text-xs text-slate-500">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
};
