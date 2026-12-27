import { describe, expect, it } from 'vitest';

import { type WarningContext, invoiceWarnings } from './invoice-warnings';

const line = (description: string, unitCents: number) => ({ description, quantity: 1, unitCents });
const full = [line('Session', 22500)];
const lessDeposit = [...full, line('Deposit paid', -11200)];
const deposit = (status: 'DRAFT' | 'ISSUED' | 'PAID') => ({
  status,
  number: status === 'DRAFT' ? null : 'EAC-2027-001',
  totalCents: 11200,
  lines: [line('50% deposit for photography session', 11200)]
});

const warn = (overrides: Partial<WarningContext>, lines = full) =>
  invoiceWarnings({
    invoice: { kind: 'BALANCE', status: 'DRAFT', lines },
    contract: { void: false, depositCents: 11200 },
    deposit: null,
    balance: null,
    ...overrides
  });

describe('invoiceWarnings', () => {
  it('is quiet when the numbers add up', () => {
    expect(warn({ deposit: deposit('PAID') }, lessDeposit)).toEqual([]);
    expect(warn({ contract: { void: false, depositCents: 0 } })).toEqual([]);
  });

  it('offers to take off a deposit paid since the draft was made', () => {
    expect(warn({ deposit: deposit('PAID') })).toEqual([
      expect.objectContaining({ takeOffDepositCents: 11200 })
    ]);
  });

  it('notices a deposit taken off that wasn’t paid', () => {
    expect(warn({ deposit: deposit('ISSUED') }, lessDeposit)[0].message).toContain(
      'but this invoice says the deposit was paid'
    );
    expect(warn({}, lessDeposit)[0].message).toContain('no deposit invoice');
  });

  it('checks a copy of a balance invoice too, but not other invoices', () => {
    const copy = (lines: typeof full) =>
      warn({ deposit: deposit('ISSUED'), invoice: { kind: 'OTHER', status: 'DRAFT', lines } });
    expect(copy(lessDeposit)).toHaveLength(1);
    expect(copy(full)).toEqual([]);
  });

  it('notices the wrong amount taken off', () => {
    const lines = [...full, line('Deposit paid', -10000)];
    expect(warn({ deposit: deposit('PAID') }, lines)[0].message).toContain('$100.00');
  });

  it('notices a deposit invoiced alongside a full balance', () => {
    const [warning] = warn({
      invoice: { kind: 'DEPOSIT', status: 'DRAFT', lines: deposit('DRAFT').lines },
      balance: { status: 'ISSUED', number: 'EAC-2027-002', totalCents: 22500, lines: full }
    });
    expect(warning.message).toContain('twice');
  });

  it('mentions a void contract, and leaves finished invoices alone', () => {
    const contract = { void: true, depositCents: 0 };
    expect(warn({ contract })).toHaveLength(1);
    expect(warn({ contract, invoice: { kind: 'BALANCE', status: 'VOID', lines: full } })).toEqual(
      []
    );
  });
});
