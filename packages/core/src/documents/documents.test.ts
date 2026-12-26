import { describe, expect, it } from 'vitest';

import type { BusinessProfile } from './business';
import {
  type ContractDetails,
  ContractDetailsSchema,
  contractProblems,
  contractTotals,
  emptyContractDetails
} from './contract';
import {
  buildContractDocument,
  buildFeatureReleaseDocument,
  buildParentConsentDocument,
  eventDetailsFrom
} from './contract-wording';
import {
  balanceInvoiceLines,
  depositInvoiceLines,
  formatInvoiceNumber,
  invoiceProblems,
  invoiceTotalCents,
  todayInBC
} from './invoice';
import { type DocumentModel, DocumentModelSchema } from './model';
import { formatCents, formatDateOnly } from './money';

const business: BusinessProfile = {
  legalName: 'Test Owner',
  businessName: 'Test Studio',
  mailingAddress: '1 Example St\nVictoria, BC',
  email: 'studio@example.com',
  etransferEmail: 'pay@example.com'
};

const details = (over: Record<string, unknown> = {}): ContractDetails =>
  ContractDetailsSchema.parse({
    jobType: 'EVRYDAY',
    agreementDate: '2027-01-05',
    clientName: 'Alex Client',
    clientEmail: 'alex@example.com',
    sessionDate: '2027-01-20',
    sessionTime: '11:00 am',
    location: 'Beacon Hill Park',
    duration: '45 minutes',
    purpose: 'Portraits',
    imageCount: 10,
    priceLines: [{ label: 'Evryday session', amountCents: 22500 }],
    ...over
  });

const textOf = (doc: DocumentModel) => JSON.stringify(doc.blocks);

describe('contract totals', () => {
  it('rounds the deposit down to a whole dollar and leaves the rest as the balance', () => {
    expect(contractTotals(details())).toMatchObject({
      totalCents: 22500,
      depositCents: 11200,
      balanceCents: 11300
    });
  });

  it('never discounts below zero', () => {
    const d = details({ discount: { label: 'Voucher', amountCents: 99999 } });
    expect(contractTotals(d)).toMatchObject({ discountCents: 22500, totalCents: 0 });
  });

  it('is zero for a gifted session, whatever the prices say', () => {
    expect(contractTotals(details({ clauses: { gifted: true } })).totalCents).toBe(0);
  });
});

describe('contract problems', () => {
  it('is empty when everything needed is there', () => {
    expect(contractProblems(details(), business)).toEqual([]);
  });

  it('lists what an empty draft is missing', () => {
    const problems = contractProblems(emptyContractDetails(), null);
    expect(problems).toContain('Client name');
    expect(problems).toContain('Add your business details in Settings.');
  });

  it('asks for the extra details a switched-on section needs', () => {
    const d = details({ clauses: { minorsEvent: true, passionProjects: true } });
    expect(contractProblems(d, business)).toEqual(
      expect.arrayContaining(['Event organizer', 'Name to show in the feature'])
    );
  });
});

describe('contract wording', () => {
  it('leaves no unfilled placeholder in a complete contract', () => {
    const doc = buildContractDocument(details(), business);
    expect(DocumentModelSchema.parse(doc)).toEqual(doc);
    expect(textOf(doc)).not.toMatch(/\[to be completed\]|\[number\]|undefined|null/);
  });

  it('puts the signatures last, on their own page', () => {
    for (const clauses of [{}, { passionProjects: true }]) {
      const { blocks } = buildContractDocument(details({ clauses }), business);
      expect(blocks.at(-1)?.type).toBe('signatures');
      const lastBreak = blocks.map((b) => b.type).lastIndexOf('pageBreak');
      expect(blocks[lastBreak + 1]).toMatchObject({ text: 'Confirmation & Signatures' });
    }
  });

  it('follows the switches', () => {
    const on = textOf(buildContractDocument(details(), business));
    expect(on).toContain('AI Use Restriction');
    expect(on).toContain('the deposit is kept');
    expect(on).not.toContain('Passion Projects');

    const off = textOf(
      buildContractDocument(
        details({ clauses: { aiRestriction: false, deposit: false } }),
        business
      )
    );
    expect(off).not.toContain('AI Use Restriction');
    expect(off).not.toContain('the deposit is kept');
    expect(off).toContain('No deposit is required');
  });

  it('charges nothing and mentions no refund for a gifted session', () => {
    const text = textOf(buildContractDocument(details({ clauses: { gifted: true } }), business));
    expect(text).toContain('There is no fee');
    expect(text).not.toMatch(/refund|Balance|final payment/);
  });

  it('does not offer extra images for events', () => {
    const text = textOf(buildContractDocument(details({ jobType: 'AS_IT_UNFOLDS' }), business));
    expect(text).toContain('single edited gallery');
    expect(text).not.toContain('preview gallery');
  });

  it('builds the consent form and release', () => {
    const d = details({
      event: { name: 'Camp', organizer: 'Camp Co', photoPurpose: 'its website' },
      feature: { nameAsShown: 'Alex' }
    });
    expect(textOf(buildParentConsentDocument(eventDetailsFrom(d), business))).toContain('Camp Co');
    // With no event details, the forms use what the contract says.
    expect(eventDetailsFrom(details())).toMatchObject({
      organizer: 'Alex Client',
      photoPurpose: 'Portraits'
    });
    expect(textOf(buildFeatureReleaseDocument(d, business))).toContain('about Alex');
  });
});

describe('wording changed for one contract', () => {
  it('uses the standard wording until it is rewritten, then exactly what was typed', () => {
    expect(textOf(buildContractDocument(details(), business))).toContain('up to 10 finished');
    const doc = buildContractDocument(
      details({ customDeliverables: 'One gallery.\n\n- 5 prints\n- 1 album\n\nDone by May.' }),
      business
    );
    const at = doc.blocks.findIndex((b) => b.type === 'heading' && b.text === 'Deliverables');
    expect(doc.blocks.slice(at + 1, at + 4)).toEqual([
      { type: 'paragraph', text: 'One gallery.' },
      { type: 'list', items: ['5 prints', '1 album'], ordered: false },
      { type: 'paragraph', text: 'Done by May.' }
    ]);
    expect(textOf(doc)).not.toContain('finished and edited');
  });

  it('drops the due dates from the price rows when the payment terms are rewritten', () => {
    const text = textOf(
      buildContractDocument(details({ customPaymentTerms: 'All due at delivery.' }), business)
    );
    expect(text).toContain('All due at delivery.');
    expect(text).not.toContain('due at booking');
  });

  it('takes a deposit of any size up to the total', () => {
    const custom = details({ customDepositCents: 5000 });
    expect(depositInvoiceLines(custom)[0]).toMatchObject({ unitCents: 5000 });
    expect(depositInvoiceLines(custom)[0].description).not.toContain('50%');
    expect(contractTotals(custom)).toMatchObject({ depositCents: 5000, balanceCents: 17500 });
    expect(textOf(buildContractDocument(custom, business))).not.toContain('50%');
    expect(contractProblems(details({ customDepositCents: 99999 }), business)).toEqual([
      'A deposit no larger than the total'
    ]);
    expect(contractProblems(details({ customDepositCents: 0 }), business)).toHaveLength(1);
  });

  it('describes the preview gallery only when there is something to choose', () => {
    const headings = (d: ContractDetails) =>
      buildContractDocument(d, business).blocks.flatMap((b) =>
        b.type === 'heading' ? b.text : []
      );
    expect(headings(details())).toContain('Preview Gallery');
    const event = headings(details({ jobType: 'AS_IT_UNFOLDS' }));
    expect(event).toContain('Final Gallery');
    expect(event).not.toContain('Preview Gallery');
  });

  it('will not send an emptied section', () => {
    expect(contractProblems(details({ customDeliverables: '' }), business)).toEqual([
      'Deliverables wording'
    ]);
  });

  it('asks for initials only when other people take part', () => {
    const initialed = (d: ContractDetails) =>
      buildContractDocument(d, business).blocks.filter((b) => b.type === 'heading' && b.initials);
    expect(initialed(details())).toHaveLength(0);
    expect(initialed(details({ clauses: { participants: true } }))).toHaveLength(1);
  });
});

describe('invoices', () => {
  it('bills the deposit, then everything else', () => {
    const d = details({ discount: { label: 'Voucher', amountCents: 1500 } });
    const deposit = invoiceTotalCents(depositInvoiceLines(d));
    const balance = balanceInvoiceLines(d, { extraImages: 3, depositCents: deposit });
    expect(deposit).toBe(10500);
    expect(deposit + invoiceTotalCents(balance)).toBe(22500 - 1500 + 3 * 700);
  });

  it('formats numbers and restarts by BC year', () => {
    expect(formatInvoiceNumber(2027, 1)).toBe('EAC-2027-001');
    expect(formatInvoiceNumber(2027, 1000)).toBe('EAC-2027-1000');
    // Late on New Year's Eve in BC is already January 1 in UTC.
    expect(todayInBC(new Date('2027-01-01T06:30:00Z'))).toBe('2026-12-31');
  });

  it('lists what is missing', () => {
    expect(invoiceProblems({ billTo: '', lines: [] }, null)).toHaveLength(3);
  });
});

describe('formatting', () => {
  it('prints cents and dates plainly', () => {
    expect(formatCents(22500)).toBe('$225.00');
    expect(formatCents(-1500)).toBe('-$15.00');
    expect(formatDateOnly('2027-01-05')).toBe('January 5, 2027');
  });
});
