import { z } from 'zod';

const text = (max: number) => z.string().trim().max(max);
const email = text(200).email();

/**
 * Who the documents come from. Entered on the admin settings page and stored in the database.
 * Never hardcode these values: this repo is public and the address is private.
 */
export const BusinessProfileSchema = z.object({
  legalName: text(200).min(1),
  businessName: text(200).min(1),
  /** One line per row, as it should print. */
  mailingAddress: text(500).min(1),
  email,
  etransferEmail: email
});
export type BusinessProfile = z.infer<typeof BusinessProfileSchema>;
