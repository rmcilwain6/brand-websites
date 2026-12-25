import { z } from 'zod';

/**
 * A finished document as plain data: headings, paragraphs, lists, tables, and places to sign.
 *
 * The wording is turned into this shape once (see contract-wording.ts), and the PDF code only
 * draws it. When a contract or invoice is issued, this is what gets stored, so later changes to
 * the wording or prices can't alter something a client already received.
 */
export const DocumentBlockSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('heading'),
    text: z.string(),
    level: z.union([z.literal(2), z.literal(3)]),
    /** Leaves room beside the heading for the client to initial. */
    initials: z.boolean().optional()
  }),
  z.object({ type: z.literal('paragraph'), text: z.string() }),
  z.object({ type: z.literal('list'), items: z.array(z.string()), ordered: z.boolean() }),
  /** Label and value pairs, such as session details. */
  z.object({
    type: z.literal('details'),
    rows: z.array(z.tuple([z.string(), z.string()])),
    /** Taller blank lines, with room to sign. */
    toSign: z.boolean().optional()
  }),
  /** Prices. The last `totalRows` rows are emphasised. */
  z.object({
    type: z.literal('amounts'),
    rows: z.array(z.tuple([z.string(), z.string()])),
    totalRows: z.number().int().min(0)
  }),
  /** A line to initial. */
  z.object({ type: z.literal('initials'), label: z.string() }),
  /** An empty box to tick by hand, with its text. */
  z.object({ type: z.literal('checkbox'), text: z.string() }),
  /** Signature blocks side by side. Empty `name` prints a blank line to fill in. */
  z.object({
    type: z.literal('signatures'),
    parties: z.array(z.object({ party: z.string(), name: z.string(), role: z.string().optional() }))
  }),
  z.object({ type: z.literal('pageBreak') })
]);
export type DocumentBlock = z.infer<typeof DocumentBlockSchema>;

export const DocumentModelSchema = z.object({
  title: z.string(),
  blocks: z.array(DocumentBlockSchema)
});
export type DocumentModel = z.infer<typeof DocumentModelSchema>;
