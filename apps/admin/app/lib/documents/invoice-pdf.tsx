import {
  formatCents,
  formatDateOnly,
  type InvoiceDocument,
  invoiceTotalCents,
  lineTotalCents
} from '@repo/core';
import { type DocumentProps, renderToBuffer, StyleSheet, Text, View } from '@react-pdf/renderer';
import * as React from 'react';

import { registerFonts } from './fonts';
import {
  clean,
  COLORS,
  DetailRows,
  Heading2,
  Label,
  LetterPage,
  PdfDocument,
  stampFor,
  TitleBlock
} from './parts';

const styles = StyleSheet.create({
  parties: { flexDirection: 'row', marginTop: 6, marginBottom: 18 },
  party: { flex: 1, paddingRight: 20 },
  row: {
    flexDirection: 'row',
    paddingVertical: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.rule
  },
  headerRow: { paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: COLORS.dark },
  description: { flex: 1, paddingRight: 12 },
  quantity: { width: 54, textAlign: 'right' },
  price: { width: 86, textAlign: 'right' },
  amount: { width: 110, textAlign: 'right' },
  total: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 12,
    fontSize: 13,
    fontWeight: 700,
    color: COLORS.dark
  },
  tax: { textAlign: 'right', fontSize: 9, color: COLORS.muted, marginTop: 2, marginBottom: 6 }
});

const Party = ({ label, lines }: { label: string; lines: string }) => (
  <View style={styles.party}>
    <Label>{label}</Label>
    <Text style={{ marginTop: 3 }}>{clean(lines) || '[to be completed]'}</Text>
  </View>
);

const InvoicePages = ({
  invoice,
  options
}: {
  invoice: InvoiceDocument;
  options: InvoicePdfOptions;
}) => {
  const { from } = invoice;
  const number = options.draft ? 'Draft' : invoice.number;
  const details: [string, string][] = [
    ['Invoice number', number],
    ['Issued', invoice.issuedOn ? formatDateOnly(invoice.issuedOn) : 'When sent']
  ];
  if (invoice.dueOn) details.push(['Due', formatDateOnly(invoice.dueOn)]);
  // The owner's name only needs its own line when the business goes by another one.
  const names =
    from.legalName === from.businessName ? [from.legalName] : [from.businessName, from.legalName];

  return (
    <PdfDocument title={`Invoice ${number}`}>
      <LetterPage reference={`Invoice · ${number}`} stamp={stampFor(options)}>
        <TitleBlock title="Invoice" />
        <DetailRows rows={details} />

        <View style={styles.parties}>
          <Party label="Bill to" lines={invoice.billTo} />
          <Party label="From" lines={[...names, from.mailingAddress, from.email].join('\n')} />
        </View>

        <View>
          <View style={[styles.row, styles.headerRow]} fixed>
            <View style={styles.description}>
              <Label>Description</Label>
            </View>
            <View style={styles.quantity}>
              <Label>Quantity</Label>
            </View>
            <View style={styles.price}>
              <Label>Price</Label>
            </View>
            <View style={styles.amount}>
              <Label>Amount</Label>
            </View>
          </View>
          {invoice.lines.map((line, index) => (
            <View key={index} style={styles.row} wrap={false}>
              <Text style={styles.description}>{clean(line.description)}</Text>
              <Text style={styles.quantity}>{line.quantity}</Text>
              <Text style={styles.price}>{formatCents(line.unitCents)}</Text>
              <Text style={styles.amount}>{formatCents(lineTotalCents(line))}</Text>
            </View>
          ))}
        </View>

        <View wrap={false}>
          <View style={styles.total}>
            <Text style={{ marginRight: 24 }}>Total (CAD)</Text>
            <Text>{formatCents(invoiceTotalCents(invoice.lines))}</Text>
          </View>
          <Text style={styles.tax}>GST/PST: Not applicable</Text>
        </View>

        {invoice.notes.trim() !== '' && (
          <>
            <Heading2>Notes</Heading2>
            <Text style={{ marginBottom: 7 }}>{clean(invoice.notes)}</Text>
          </>
        )}

        <View wrap={false}>
          <Heading2>Payment</Heading2>
          <DetailRows rows={[['E-transfer to', from.etransferEmail]]} />
        </View>
      </LetterPage>
    </PdfDocument>
  );
};

export type InvoicePdfOptions = { draft: boolean; void?: boolean };

/** Draws an invoice. A draft has no number yet and can have an empty `issuedOn`. Server only. */
export const renderInvoicePdf = async (
  invoice: InvoiceDocument,
  options: InvoicePdfOptions
): Promise<Buffer> => {
  registerFonts();
  return renderToBuffer(
    (<InvoicePages invoice={invoice} options={options} />) as React.ReactElement<DocumentProps>
  );
};
