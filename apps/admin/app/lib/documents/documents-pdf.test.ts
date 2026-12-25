import {
  buildContractDocument,
  BLANK_EVENT,
  buildFeatureReleaseDocument,
  buildGuestConsentDocument,
  buildParentConsentDocument,
  buildVenueSign,
  type BusinessProfile,
  type ContractDetails,
  ContractDetailsSchema,
  eventDetailsFrom,
  type InvoiceDocument
} from '@repo/core';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@repo/db', () => ({ prisma: {} }));

import { splitLongWord } from './fonts';
import { pdfFilename, renderDocumentPdf, renderInvoicePdf, renderSignPdf } from './index';
import { clean } from './parts';
import { horizontalLines, readPages } from './test-pdf';

const business: BusinessProfile = {
  legalName: 'Test Owner',
  businessName: 'Test Studio',
  mailingAddress: '1 Example St\nVictoria, BC',
  email: 'studio@example.com',
  etransferEmail: 'pay@example.com'
};

const details = (over: Record<string, unknown> = {}): ContractDetails =>
  ContractDetailsSchema.parse({
    agreementDate: '2027-01-05',
    clientName: 'Alex Client',
    clientEmail: 'alex@example.com',
    sessionDate: '2027-01-20',
    location: 'Beacon Hill Park',
    imageCount: 10,
    priceLines: [{ label: 'Evryday session', amountCents: 22500 }],
    ...over
  });

const long = {
  clientName: 'W'.repeat(200),
  clientBusinessName: 'An Example Business With a Very Long Name '.repeat(4).trim(),
  purpose: 'Many different things. '.repeat(40),
  specialTerms: 'A line of terms, Zoë’s café · Łucja & Nguyễn.\n\n'.repeat(80),
  priceLines: Array.from({ length: 20 }, () => ({ label: 'Add-on', amountCents: 10000000 }))
};
const allClauses = { businessUse: true, minorsEvent: true, passionProjects: true };

const contractPages = async (d: ContractDetails, draft = false) =>
  readPages(await renderDocumentPdf(buildContractDocument(d, business), { draft }));

/** Every line to write on: not the full-width rules under headings, or the DRAFT box on top. */
const linesToSign = (page: string) =>
  horizontalLines(page).filter(([left, right, top]) => right - left < 300 && top > 60);

describe('renderDocumentPdf', () => {
  // OpenSign places its fields by coordinates. If this fails, its templates need moving too.
  it('puts the signature and date lines in the same place whatever the length', async () => {
    const short = await contractPages(details());
    const longer = await contractPages(details(long));
    const draft = await contractPages(details(), true);
    expect(longer.length).toBeGreaterThan(short.length + 2);

    const lines = linesToSign(short.at(-1)!);
    expect(lines).toEqual(
      expect.arrayContaining([
        [64, 290, 480],
        [64, 290, 534.5],
        [322, 548, 480],
        [322, 548, 534.5]
      ])
    );
    expect(linesToSign(longer.at(-1)!)).toEqual(lines);
    expect(linesToSign(draft.at(-1)!)).toEqual(lines);
  });

  it('keeps the Passion Projects initials and signatures in place too', async () => {
    const short = await contractPages(details({ clauses: { passionProjects: true } }));
    const longer = await contractPages(
      details({ ...long, clauses: allClauses, feature: { isBusiness: true } })
    );
    const lines = linesToSign(short.at(-1)!);
    expect(lines).toEqual(
      expect.arrayContaining([
        [64, 148, 241.1],
        [64, 148, 285.9],
        [64, 290, 480]
      ])
    );
    expect(linesToSign(longer.at(-1)!)).toEqual(lines);
  });

  it('fits the consent form and the release on one page each', async () => {
    const d = details({
      clauses: allClauses,
      event: { name: 'Winter Showcase', organizer: 'Example Society', photoPurpose: 'its website' }
    });
    const parent = (d: ContractDetails, b: BusinessProfile) =>
      buildParentConsentDocument(eventDetailsFrom(d), b);
    const guest = (d: ContractDetails, b: BusinessProfile) =>
      buildGuestConsentDocument(eventDetailsFrom(d), b);
    for (const build of [parent, guest, buildFeatureReleaseDocument]) {
      const pages = readPages(await renderDocumentPdf(build(d, business), { draft: false }));
      expect(pages).toHaveLength(1);
      if (build === buildFeatureReleaseDocument) {
        expect(linesToSign(pages[0])).toContainEqual([64, 290, 600]);
      }
    }
  });

  it('draws an empty draft', async () => {
    const pages = await contractPages(ContractDetailsSchema.parse({}), true);
    expect(pages.length).toBeGreaterThan(1);
  });
});

describe('renderInvoicePdf', () => {
  const invoice = (over: Partial<InvoiceDocument> = {}): InvoiceDocument => ({
    number: 'EAC-2027-001',
    issuedOn: '2027-01-05',
    dueOn: null,
    from: business,
    billTo: 'Alex Client\nalex@example.com',
    lines: [{ description: '50% deposit', quantity: 1, unitCents: 11200 }],
    notes: '',
    ...over
  });

  it('puts one line on one page and carries many onto more', async () => {
    const one = await renderInvoicePdf(invoice(), { draft: false });
    expect(readPages(one)).toHaveLength(1);
    expect(one.toString('latin1')).toContain('(Invoice EAC-2027-001)');

    const line = { description: 'Add-on', quantity: 1, unitCents: 1000 };
    const many = invoice({ lines: Array.from({ length: 25 }, () => line) });
    expect(readPages(await renderInvoicePdf(many, { draft: false }))).toHaveLength(2);
  });

  it('never shows a number or needs a date on a draft', async () => {
    const pdf = await renderInvoicePdf(invoice({ issuedOn: '' }), { draft: true });
    expect(pdf.toString('latin1')).toContain('(Invoice Draft)');
  });

  it('marks a void invoice on the page', async () => {
    const [plain] = readPages(await renderInvoicePdf(invoice(), { draft: false }));
    const [marked] = readPages(await renderInvoicePdf(invoice(), { draft: false, void: true }));
    // The watermark is the only text this big.
    expect(plain).not.toMatch(/ 150 Tf/);
    expect(marked).toMatch(/ 150 Tf/);
  });
});

describe('clean', () => {
  it('keeps line breaks, accents and typographic characters', () => {
    const text = 'Zoë’s “café” · Łucja & Nguyễn – $5\n\nNext';
    expect(clean(text.normalize('NFD').replace(/\n/g, '\r\n'))).toBe(text);
  });

  it('replaces letters the fonts lack instead of garbling the text', () => {
    expect(clean('王小明 Lee\u200b')).toBe('??? Lee');
  });
});

describe('splitLongWord', () => {
  it('leaves ordinary words whole', () => {
    expect(splitLongWord('misunderstandings')).toEqual([
      { string: 'misunderstandings', hyphen: null }
    ]);
  });

  it('breaks long links after punctuation without changing or hyphenating them', () => {
    const link = 'https://www.example.com/a-long/path/to/somewhere?with=parameters';
    const parts = splitLongWord(link);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.map((part) => part.string).join('')).toBe(link);
    expect(parts.every((part) => part.hyphen === null)).toBe(true);
  });
});

describe('pdfFilename', () => {
  it('joins the useful parts', () => {
    expect(pdfFilename('Session Agreement', 'Alex Client')).toBe(
      'Session-Agreement-Alex-Client.pdf'
    );
    expect(pdfFilename('EAC-2027-001', 'Invoice', false)).toBe('EAC-2027-001-Invoice.pdf');
  });

  it('turns accents into plain letters and drops what it cannot', () => {
    expect(pdfFilename('Zoë Łukasz Nguyễn')).toBe('Zoe-Lukasz-Nguyen.pdf');
    expect(pdfFilename('Session Agreement', '王小明')).toBe('Session-Agreement.pdf');
    expect(pdfFilename('王小明')).toBe('Document.pdf');
  });

  it('leaves nothing that could change the header or the path', () => {
    const name = pdfFilename('a"; filename=../../x.exe\r\nSet-Cookie: b=1', 'c'.repeat(500));
    expect(name).toMatch(/^[A-Za-z0-9-]+\.pdf$/);
    expect(name.length).toBeLessThan(140);
  });
});

describe('event forms and the venue sign', () => {
  const filled = {
    name: 'Riverside Community Dinner and Fundraiser',
    date: 'January 20, 2027',
    location: '100 Example Street, Kamloops, BC',
    organizer: 'The Riverside Neighbourhood Association',
    photoPurpose: 'its website, newsletter, social media and next year’s grant applications'
  };

  it('each fit on one page, filled in or blank', async () => {
    const options = { draft: false };
    for (const event of [BLANK_EVENT, filled]) {
      const forms = [buildGuestConsentDocument, buildParentConsentDocument];
      for (const build of forms) {
        const pdf = await renderDocumentPdf(build(event, business), options);
        expect(readPages(pdf)).toHaveLength(1);
      }
      expect(readPages(await renderSignPdf(buildVenueSign(event, business), options))).toHaveLength(
        1
      );
    }
    const long = {
      ...filled,
      name: 'The Annual Gathering of Example Societies '.repeat(4).trim(),
      organizer: 'The Example Society of the Interior '.repeat(5).trim()
    };
    expect(readPages(await renderSignPdf(buildVenueSign(long, business), options))).toHaveLength(1);
  });
});
