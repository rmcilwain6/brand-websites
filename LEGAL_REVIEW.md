# Legal review: privacy policy and terms of service

> **These are drafts.** The `/privacy` and `/terms` pages were written from an audit of the
> code, not by a lawyer, and they aren't legal advice. For now Reed is reviewing them himself
> (Dec 15, 2026). If the business grows or a dispute comes up, a review by someone qualified in BC
> privacy and consumer law is still worth getting. **Target go-live: January 1, 2027.**

Pages: `apps/evrydayarchive-web/app/privacy/page.tsx`, `apps/evrydayarchive-web/app/terms/page.tsx`.

## 1. Placeholders in the page text

None left. Placeholders render as an orange `[P#: …]` marker (the `Placeholder` component in
`app/components/legal-page.tsx`). To check none have come back:
`grep -rn "Placeholder id=" apps/evrydayarchive-web/app`.

### Resolved (Reed's answers, Dec 14, 2026)

| ID  | Answer                                                                                  | How the pages use it                                                                                                                                                                 |
| --- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P1  | Effective date: January 1, 2027.                                                        | Shown under the title on both pages.                                                                                                                                                 |
| P2  | Neon region is AWS us-west-2 (Oregon).                                                  | Privacy lists Neon with the US providers and says the database is in the western United States.                                                                                      |
| P3  | OpenSign for e-signatures.                                                              | Privacy says contracts are sent and signed with OpenSign, and lists it as a provider. No invoicing or accounting tool was named, so none is listed (see question 1).                 |
| P4  | Interview audio is kept in Google Workspace for up to a year after the session.         | Privacy describes this in the Passion Projects section, lists Google Workspace as a provider, and adds a retention line.                                                             |
| P5  | No GST. The business is under the registration threshold.                               | Terms: "I'm not registered for GST at the moment, so no GST is added. If that changes, I'll say so clearly before you book."                                                         |
| P6  | Referral vouchers are sent once the referred person confirms with a deposit.            | Terms: "I send it once the person they referred confirms their session by paying their deposit."                                                                                     |
| Q1  | Session agreement shared (usage, copyright, payment, client responsibility, liability). | Terms "Your photos", "Pricing" and "Limits of liability" now summarise the agreement's wording. Privacy "Photos and galleries" covers portfolio and promotional use and the opt-out. |

## 2. Proposed defaults to confirm

These are written into the pages as if decided. Change the wording if you'd rather do something
else.

| Topic                                | What the draft says                                                                                                                                                                                                                                                                                              | Notes                                                                                                                                                                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Client record retention              | Booking details, contracts, invoices and payment records kept six years after the end of the tax year they relate to, then deleted.                                                                                                                                                                              | Matches CRA's general six-year rule for business records. The brief left this open.                                                                                      |
| Requests that don't become bookings  | Deleted within two years of last contact.                                                                                                                                                                                                                                                                        | Nothing in the code deletes old rows. This would be a manual clean-up (or a future admin job).                                                                           |
| Vouchers and referrals               | Kept with their booking, and at least a year after the voucher is used or expires.                                                                                                                                                                                                                               | Same: manual for now.                                                                                                                                                    |
| Private gallery access logs (IP, UA) | Kept up to 12 months.                                                                                                                                                                                                                                                                                            | `GalleryAccessLog` rows are never deleted today. Either clean them up periodically or change the promise.                                                                |
| Decisions about a person             | Information used to decide something about someone (e.g. whether to feature a Passion Project) kept at least a year.                                                                                                                                                                                             | Based on PIPA's one-year rule for information used to make a decision. Confirm with your reviewer.                                                                       |
| Response time for privacy requests   | "Within 30 business days".                                                                                                                                                                                                                                                                                       | My understanding of PIPA's deadline. Confirm with your reviewer.                                                                                                         |
| Breach notice                        | "If something goes wrong in a way that puts you at risk, I'll tell you."                                                                                                                                                                                                                                         | A promise rather than a legal statement. BC PIPA doesn't (as far as I know) have a mandatory breach notice rule like PIPEDA's, so check you're comfortable with it.      |
| Notice of policy changes             | Significant changes emailed in advance, where you have the person's email.                                                                                                                                                                                                                                       | Drop "by email" if that isn't practical.                                                                                                                                 |
| Voucher value over the session price | "The difference isn't paid out."                                                                                                                                                                                                                                                                                 | Matches `voucherDiscountCents` in `@repo/core`, which caps the discount at the total.                                                                                    |
| Liability                            | Summarises the session agreement: reasonable care; lost or unusable images limited to a refund of the session fee; not liable for injury, loss or damage, events beyond control, or missed images from late arrival etc. Adds: no liability for indirect losses, and non-waivable consumer rights are preserved. | A blanket exclusion for injury may not be enforceable in BC, especially where negligence is involved. Ask your reviewer about this, in both the terms and the agreement. |
| Dispute forum                        | Courts of British Columbia, after trying to talk it through.                                                                                                                                                                                                                                                     |                                                                                                                                                                          |
| Site content                         | Photos, text, logo and design belong to Evryday Archive Co or the people credited. Don't reuse without asking.                                                                                                                                                                                                   |                                                                                                                                                                          |

## 3. Open questions

### Still open

1. **Children and other people at events.** Reed's position (Dec 15): anyone can ask for a photo
   to be taken down for any reason, and a parent's request about a child under 18 is always
   honoured. The privacy policy now says this, in a new "If you're in a photo but didn't book the
   session" section under Photos and galleries. The harder question is the legal basis for
   photographing guests, including children, at an event where only the client signed. Those
   photos also stay in the client's gallery and on Reed's drives. Things to think about:
   - Add a line to event and wedding contracts saying the client will let guests know a
     photographer is there, and will pass on any guest's wish not to be photographed.
   - Keep the current practice of not posting photos publicly when permission wasn't clear (as with
     the Science Centre work). Consider asking a parent before featuring an identifiable child in
     portfolio or promotion.
2. **Passion Projects contract section.** No Passion Projects contract has been sent yet. Write the
   feature section (audio interview, written feature, review before publishing, where it's shared)
   before the first one goes out. Then update `CAMPAIGN.copy` in `packages/core/src/campaigns.ts`
   and bump `ackVersion` if the acknowledgement wording changes. Check that the privacy policy's
   description still matches.
3. **Standard session agreement.** The sample agreement was a variant with the deposit and
   cancellation clauses taken out, because the job had already started. Reed has a few variants.
   Before go-live, compare the terms against the standard version: the 50% deposit, the 48-hour
   cancellation and weather rules, and what happens if Reed has to cancel. The terms currently state
   the cancellation policy themselves, taken from the FAQ. Also consider adding a line saying the
   website terms apply where the agreement says nothing.
4. **"It's yours" on the Process page.** Reed agrees this is worth softening, as part of a wider
   pass on site copy written 9 to 12 months ago. It isn't changed in this PR. Suggested wording for
   step 05: "From there, it's yours to download, print, share and keep, under the licence in your
   session agreement."
5. **OpenSign storage (optional).** OpenSign's privacy policy doesn't say where signed documents
   are stored, which cloud host it uses, how long it keeps documents, or where the company (Qik
   Innovations Private Limited) is based. The policy says contracts "may also be stored outside
   Canada". To be specific, ask OpenSign, or download signed contracts to Drive and delete them from
   OpenSign.

### Resolved (Dec 15, 2026)

- **Records:** invoices, contracts and income and expense records are kept in Google Drive and
  Sheets. Email is on Google Workspace. The privacy policy says both.
- **Business address:** not shown. Neither page needs a street address. The pages give Reed's name,
  email and "British Columbia, Canada".
- **Instagram DMs:** the general mention in the policy is enough.
- **Licence wording:** fine for now. Revisit if a real disagreement shows where the wording matters.
- **Referral voucher emails:** Reed is comfortable emailing a referrer their code, saying who
  referred them and offering to delete their details. The policy already says referrers can ask
  for their details to be deleted.
- **Formal legal review:** not planned for now (see the note at the top).

## 4. Things the audit found that may need a code change

Per the brief, none of these were changed in this PR. They're recorded here for you to decide.

1. **Meta Pixel loads without consent.** `app/components/meta-pixel.tsx` loads
   `connect.facebook.net/en_US/fbevents.js` with `strategy="afterInteractive"` on every page,
   for every visitor, and fires `PageView`. It sets the `_fbp` cookie (and `_fbc` when someone
   arrives from a Facebook ad click). There's no banner or opt-out on the site. Canadian privacy
   regulators generally accept notice plus an easy opt-out for this kind of advertising tracking,
   but some reviewers will recommend a consent banner or at least an opt-out toggle. The privacy
   policy currently tells people how to block it in their browser and Meta settings.
   **Reed (Dec 15):** undecided, and leaning towards removing it if he doesn't run ads. If it's
   removed, delete the Meta Pixel bullet and the Meta provider line from the privacy policy, and
   the cookie note about `_fbp`.
2. **Private gallery URLs are sent to Meta and Vercel.** The Pixel, Vercel Analytics and Speed
   Insights are all in the root layout, so they run on `/private/[token]`. The gallery's secret
   access token is in that URL, so it's sent to Meta with the `PageView`. The password still
   protects the gallery, but consider not loading the Pixel (and stripping the path for analytics)
   on `/private/*`.
3. **Retention isn't automated.** Nothing deletes old inquiries, bookings, vouchers, waitlist
   emails or gallery access logs. The retention section of the policy will need a manual routine
   or a scheduled job.
4. **No unsubscribe for "Get updates".** `WaitlistEntry` has only `email` and `createdAt`.
   **Reed (Dec 15):** the signup isn't being used and no emails have been sent to it, so he'd
   rather remove it. If it's removed, delete the "Email updates" sections and retention line from
   the privacy policy, and decide what to do with the stored addresses (delete them, or keep them
   without emailing).
5. **Coming-soon mode hides the legal pages.** When `NEXT_PUBLIC_COMING_SOON=true`, `middleware.ts`
   redirects everything except `/coming-soon`, so `/privacy` and `/terms` aren't reachable, and the
   coming-soon page (which collects emails) has no footer. Not an issue while the site is live, but
   add `/privacy` and `/terms` to the middleware allow-list if you ever turn coming-soon mode back
   on.
6. **Footer "Get updates" and coming-soon waitlist forms** don't have the "By sending this…"
   line, since the brief scoped it to booking and application forms (and the contact form, which
   I included). The footer now has Privacy and Terms links right below the signup.
