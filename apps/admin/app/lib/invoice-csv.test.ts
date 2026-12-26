import { describe, expect, it } from 'vitest';

import { type InvoiceCsvRow, csvText, invoicesCsv } from './invoice-csv';

const row = (overrides: Partial<InvoiceCsvRow> = {}): InvoiceCsvRow => ({
  number: 'EAC-2027-001',
  issuedOn: '2027-01-05',
  clientName: 'Ana Sample',
  kind: 'BALANCE',
  lines: [
    { description: 'Session', quantity: 1, unitCents: 22500 },
    { description: 'Additional images', quantity: 3, unitCents: 700 }
  ],
  totalCents: 24600,
  status: 'ISSUED',
  paidOn: null,
  paymentMethod: null,
  ...overrides
});
const lineFor = (overrides: Partial<InvoiceCsvRow>) =>
  invoicesCsv([row(overrides)]).split('\r\n')[1];

describe('csvText', () => {
  it.each([
    ['plain', 'plain'],
    ['Sample, Ana', '"Sample, Ana"'],
    ['The "Studio"', '"The ""Studio"""'],
    ['two\nlines', '"two\nlines"'],
    ['a-b @ home', 'a-b @ home']
  ])('quotes %j', (value, cell) => {
    expect(csvText(value)).toBe(cell);
  });

  it.each(['=1+1', '+1', '-1', '@SUM(A1)', '\tx', ' =1+1', '=HYPERLINK("http://example.com","x")'])(
    'stops %j running as a formula',
    (value) => {
      expect(csvText(value)).toMatch(/^"'/);
    }
  );
});

describe('invoicesCsv', () => {
  it('starts with a byte order mark and a header', () => {
    expect(invoicesCsv([])).toMatch(/^\uFEFFNumber,Issue date,Client,Kind,Description,Total/);
  });

  it('writes amounts as numbers', () => {
    expect(lineFor({ status: 'PAID', paidOn: '2027-01-09', paymentMethod: 'E_TRANSFER' })).toBe(
      'EAC-2027-001,2027-01-05,Ana Sample,Balance,Session; Additional images x 3,246.00,0.00,Paid,2027-01-09,E-transfer'
    );
  });

  it('counts a void invoice as 0 and keeps its amount apart', () => {
    expect(lineFor({ status: 'VOID' })).toContain(',0.00,246.00,Void,');
  });
});
