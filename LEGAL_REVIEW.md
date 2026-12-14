# Legal review: privacy policy and terms of service

> **These are drafts.** The `/privacy` and `/terms` pages were written from an audit of the
> code, not by a lawyer. Have someone qualified in BC privacy and consumer law review them
> before they're treated as final, and don't deploy them until every placeholder below is
> resolved.

Pages: `apps/evrydayarchive-web/app/privacy/page.tsx`, `apps/evrydayarchive-web/app/terms/page.tsx`.

## 1. Placeholders in the page text

Each one renders as an orange `[P#: …]` marker on the page (the `Placeholder` component in
`app/components/legal-page.tsx`, with a `data-placeholder` attribute). To find any that remain:
`grep -rn "Placeholder id=" apps/evrydayarchive-web/app`.

| ID  | Where                       | What's needed                                            |
| --- | --------------------------- | -------------------------------------------------------- |
| P1  | Both pages, under the title | The effective date. Set it to the day the pages go live. |

### Resolved (Reed's answers, Dec 14, 2026)

| ID  | Answer                                                                                  | How the pages use it                                                                                                                                                                 |
| --- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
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

1. **Where invoices and records live.** Reed confirmed (Dec 14) that email is on Google Workspace
   and that invoices and income and expense records are made by hand, with no invoicing or
   accounting software. The policy now says Google Workspace runs email and stores interview
   recordings. If invoices, contracts or your records are also kept in Google Drive or Sheets, or
   on paper, that's covered by "Google Workspace" or needs no provider listed, but you may want to
   say so. **OpenSign:** run by Qik Innovations Private Limited. Its
   [privacy policy](https://www.opensignlabs.com/privacy-policy) doesn't say where signed
   documents are stored, which cloud host it uses, how long documents are kept, or where the
   company is based. It mentions `app.opensignlabs.com` and `eu-app.opensignlabs.com`. The policy
   says contracts "may also be stored outside Canada". To be specific, ask OpenSign where your
   account's documents are hosted, or consider downloading signed contracts and deleting them from
   OpenSign.
2. **Children in photos.** Family sessions will include children. Do you want a line saying a
   parent or guardian books and consents for them, and how a parent can ask for a child's photo to
   be taken down from the site or Instagram?
3. **Referrers didn't consent.** A booker can type in a referrer's name and Instagram, email or
   phone. That person never saw the form. The privacy policy explains this and how to have it
   removed, and asks bookers to only share details the other person would be comfortable with.
   Ask your reviewer whether that's enough under PIPA. A low-effort improvement: when you first
   contact a referrer, say how you got their details and link to `/privacy#others`.
4. **CASL (anti-spam).** Two things to check:
   - The footer "Get updates" signup stores an email. Any newsletter you send needs your
     identification and a working unsubscribe link, and you need a way to record unsubscribes.
     There's no unsubscribe flow in the code today.
   - Emailing a voucher code to a referrer who never signed up is arguably a commercial
     message. CASL has a referral exemption, but it has conditions (for example, naming the person
     who referred them). Confirm with your reviewer, and name the booker in the voucher email if
     needed (the template already says "Thanks for sending {name} my way").
5. **Passion Projects contract section.** `CAMPAIGN.copy` in `packages/core/src/campaigns.ts`
   notes the acknowledgement is a placeholder "until the contract's feature section is written".
   The terms say feature details are in the contract. Make sure that section exists before
   launch, and that the privacy policy's description of the audio and written feature matches it.
6. **The session agreement is missing things the site and terms rely on.** The sample agreement
   has no deposit clause, no cancellation or rescheduling clause, and no Passion Projects feature
   section. But the FAQ, Process page and these terms say a session is confirmed by a signed
   agreement _and_ a 50% deposit, and they state a 48-hour cancellation policy. The terms now state
   the cancellation policy themselves (taken from the FAQ) rather than saying "covered by your
   contract". Consider adding to the agreement:
   - the deposit amount, and that the date is only held once the deposit is paid;
   - the cancellation, rescheduling and weather policy, and what happens if _you_ have to cancel
     (illness, emergency);
   - a line saying the website terms also apply where the agreement is silent (the terms already
     say the agreement wins in a conflict);
   - for Passion Projects, the audio interview and written feature.
7. **Payment methods.** The terms list e-transfer, cash and cheque, from the FAQ. Update if you
   now take cards or use a payment processor (which would also be a new service provider for the
   privacy policy).
8. **Business address.** The pages give your name, email and "British Columbia, Canada". Do you
   want a mailing address or city listed? It isn't strictly required, but some reviewers prefer
   one for the privacy contact.
9. **Instagram DMs.** The process page says people can reach out by Instagram DM. The privacy
   policy mentions messages on Instagram in general terms. Confirm you're happy with that.
10. **"It's yours" on the Process page.** Step 05 says the final gallery is "yours. Download,
    print, share, keep." The agreement says you keep copyright and the client gets a licence that
    rules out selling or editing beyond basic cropping. The terms follow the agreement. Consider
    softening the Process copy so it doesn't read as a transfer of ownership.
11. **Licence wording.** The terms say the client "can't pass the licence on to someone else",
    which is my plain-language version of "non-transferable". The agreement also lets clients use
    photos commercially when that's "directly related to the stated purpose of the session".
    Confirm both read the way you intend.

## 4. Things the audit found that may need a code change

Per the brief, none of these were changed in this PR. They're recorded here for you to decide.

1. **Meta Pixel loads without consent.** `app/components/meta-pixel.tsx` loads
   `connect.facebook.net/en_US/fbevents.js` with `strategy="afterInteractive"` on every page,
   for every visitor, and fires `PageView`. It sets the `_fbp` cookie (and `_fbc` when someone
   arrives from a Facebook ad click). There's no banner or opt-out on the site. Canadian privacy
   regulators generally accept notice plus an easy opt-out for this kind of advertising tracking,
   but some reviewers will recommend a consent banner or at least an opt-out toggle. The privacy
   policy currently tells people how to block it in their browser and Meta settings.
2. **Private gallery URLs are sent to Meta and Vercel.** The Pixel, Vercel Analytics and Speed
   Insights are all in the root layout, so they run on `/private/[token]`. The gallery's secret
   access token is in that URL, so it's sent to Meta with the `PageView`. The password still
   protects the gallery, but consider not loading the Pixel (and stripping the path for analytics)
   on `/private/*`.
3. **Retention isn't automated.** Nothing deletes old inquiries, bookings, vouchers, waitlist
   emails or gallery access logs. The retention section of the policy will need a manual routine
   or a scheduled job.
4. **No unsubscribe for "Get updates".** `WaitlistEntry` has only `email` and `createdAt`. See
   question 4.
5. **Coming-soon mode hides the legal pages.** When `NEXT_PUBLIC_COMING_SOON=true`, `middleware.ts`
   redirects everything except `/coming-soon`, so `/privacy` and `/terms` aren't reachable, and the
   coming-soon page (which collects emails) has no footer. Not an issue while the site is live, but
   add `/privacy` and `/terms` to the middleware allow-list if you ever turn coming-soon mode back
   on.
6. **Footer "Get updates" and coming-soon waitlist forms** don't have the "By sending this…"
   line, since the brief scoped it to booking and application forms (and the contact form, which
   I included). The footer now has Privacy and Terms links right below the signup.
