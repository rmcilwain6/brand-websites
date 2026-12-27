/** Letters NFKD doesn't break into a plain letter and an accent. */
const PLAIN_LETTERS: Record<string, string> = {
  ß: 'ss',
  æ: 'ae',
  Æ: 'AE',
  œ: 'oe',
  Œ: 'OE',
  ø: 'o',
  Ø: 'O',
  ł: 'l',
  Ł: 'L',
  đ: 'd',
  Đ: 'D',
  ð: 'd',
  Ð: 'D',
  þ: 'th',
  Þ: 'Th'
};

/** Only letters, digits and hyphens, so a client's name can't change the response header. */
const slug = (value: string): string =>
  value
    .replace(/[^\u0000-\u007f]/g, (letter) => PLAIN_LETTERS[letter] ?? letter)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '');

/** "Session-Agreement-Alex-Client.pdf". Parts with nothing usable in them are left out. */
export const pdfFilename = (...parts: (string | false | null | undefined)[]): string =>
  `${
    parts
      .map((part) => slug(part || ''))
      .filter(Boolean)
      .join('-') || 'Document'
  }.pdf`;

/** Client details are in these files, so nothing may cache them. `filename` is from pdfFilename. */
export const pdfResponse = (req: Request, pdf: Buffer, filename: string): Response => {
  const download = new URL(req.url).searchParams.get('download') === '1';
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(pdf.length),
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff'
    }
  });
};
