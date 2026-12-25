import { describe, expect, it } from 'vitest';

import { type InvoiceForm, newLine, readForm, toForm } from './invoice-form';

const form = (lines: Partial<InvoiceForm['lines'][number]>[]): InvoiceForm => ({
  clientName: ' Ana ',
  billTo: 'Ana\nana@example.com\n',
  lines: lines.map((line) => ({ ...newLine(), ...line })),
  notes: '',
  dueOn: ''
});

describe('readForm', () => {
  it('reads quantities and dollars, and credits', () => {
    expect(
      readForm(
        form([
          { description: 'Prints', quantity: '3', price: '1,000' },
          { description: 'Credit', price: '-50' }
        ])
      )
    ).toEqual({
      clientName: 'Ana',
      billTo: 'Ana\nana@example.com',
      lines: [
        { description: 'Prints', quantity: 3, unitCents: 100000 },
        { description: 'Credit', quantity: 1, unitCents: -5000 }
      ],
      notes: '',
      dueOn: null
    });
  });

  it('leaves out rows with nothing typed in them', () => {
    expect(readForm(form([{}, { description: 'Prints', price: '5' }, {}]))?.lines).toHaveLength(1);
  });

  it.each([{ price: '12.345' }, { price: 'ten' }, { quantity: '0' }, { quantity: '1.5' }])(
    'is null while %j can’t be read',
    (bad) => {
      expect(readForm(form([{ description: 'Prints', price: '5', ...bad }]))).toBeNull();
    }
  );

  it('gives back what was saved', () => {
    const fields = {
      clientName: 'Ana',
      billTo: 'Ana',
      lines: [{ description: 'Credit', quantity: 2, unitCents: -1005 }],
      notes: 'Thanks',
      dueOn: '2027-01-31'
    };
    expect(readForm(toForm(fields))).toEqual(fields);
  });
});
