import type { Metadata } from 'next';
import Link from 'next/link';

// Subpath imports keep the core package's Zod schemas out of the page bundle.
import { REFERRAL } from '@repo/core/referrals';

import {
  CONTACT_EMAIL,
  LegalList,
  LegalPage,
  LegalSection,
  LegalSubheading,
  Placeholder,
  Term,
  linkCls
} from '../components/legal-page';

export const metadata: Metadata = {
  title: 'Terms of Service | Evryday Archive Co',
  description:
    'The plain-language terms for using the Evryday Archive Co website and booking a session: bookings, pricing, vouchers, photos and more.',
  alternates: { canonical: '/terms' }
};

const mailto = (
  <a href={`mailto:${CONTACT_EMAIL}`} className={linkCls}>
    {CONTACT_EMAIL}
  </a>
);

/** "December 31, 2027", from the same constant that stamps new referral vouchers. */
const referralExpiry = new Intl.DateTimeFormat('en-CA', {
  dateStyle: 'long',
  timeZone: 'UTC'
}).format(new Date(`${REFERRAL.expiresOn}T00:00:00Z`));

const TermsPage = () => (
  <LegalPage
    eyebrow="Terms"
    title="Terms of service"
    intro={
      <>
        These are the ground rules for using this website and booking a session with Evryday Archive
        Co. I&apos;ve kept them as short and plain as I can. If anything is unclear, email me at{' '}
        {mailto}.
      </>
    }
    effectiveDate={<Placeholder id="P1">effective date, set when published</Placeholder>}
    summary={[
      <>
        Sending a form is a request, not a booking. Your session is confirmed once we&apos;ve both
        signed a contract and your deposit is paid.
      </>,
      <>
        Your signed contract is the main agreement for your session. If it says something different
        from these terms, the contract wins.
      </>,
      <>
        Prices are on the site. No hidden fees: everything you&apos;ll pay is in your contract
        before you sign.
      </>,
      <>
        Vouchers are single use, have no cash value, and can be passed on to someone else before
        they expire.
      </>,
      <>These terms are governed by the laws of British Columbia.</>
    ]}
  >
    <LegalSection id="about" title="Who these terms are between">
      <p>
        These terms are between you and Evryday Archive Co, a sole proprietorship run by Reed
        McIlwain in British Columbia, Canada (&ldquo;I&rdquo; or &ldquo;me&rdquo;). They apply when
        you use this website and when you book a session through it. By using the site or sending a
        form, you agree to them.
      </p>
      <p>
        How I handle your personal information is covered separately in the{' '}
        <Link href="/privacy" className={linkCls}>
          privacy policy
        </Link>
        .
      </p>
    </LegalSection>

    <LegalSection id="contract" title="Your contract comes first">
      <p>
        Every session has its own signed contract (sometimes called the session agreement). It sets
        out the details of your session: the date, what you&apos;ll receive, timelines, pricing and
        how the images can be used. That contract is the controlling agreement for your session.
      </p>
      <p>
        These terms are general, and they don&apos;t replace your contract. If your contract and
        these terms ever say different things, your contract wins.
      </p>
    </LegalSection>

    <LegalSection id="bookings" title="Bookings">
      <LegalList>
        <li>
          <Term>A form is a request.</Term> Sending the booking form, a Passion Projects application
          or a message is an inquiry. It doesn&apos;t reserve a date or confirm a session, and it
          doesn&apos;t commit you to anything.
        </li>
        <li>
          <Term>A session is confirmed by contract and deposit.</Term> Once we&apos;ve agreed on the
          details, I&apos;ll send you a contract. Your session is confirmed when the contract is
          signed and your deposit (currently 50% of the session price) has been paid. The rest is
          due after the shoot, before your final images are delivered.
        </li>
        <li>
          <Term>Cancelling and rescheduling</Term> are covered by your contract. As the{' '}
          <Link href="/faq" className={linkCls}>
            FAQ
          </Link>{' '}
          explains, cancelling more than 48 hours before your session means a full refund of your
          deposit, or you can put it towards a new date. Cancelling within 48 hours means the
          deposit is kept.
        </li>
        <li>
          <Term>Accurate details.</Term> Please give accurate contact and session details, so I can
          reach you and plan properly.
        </li>
      </LegalList>

      <LegalSubheading>Passion Projects</LegalSubheading>
      <p>
        Passion Projects sessions are booked the same way as any other session: the same contract
        and deposit process applies. Applying to be featured doesn&apos;t guarantee a feature.
        Features are chosen for variety, and you&apos;ll be photographed either way. If you&apos;re
        featured, the session includes an audio-only interview and a written feature published on
        this website and shared on Instagram. You&apos;ll read the feature before it goes live. The
        details are in your contract.
      </p>
    </LegalSection>

    <LegalSection id="pricing" title="Pricing">
      <p>
        Transparent pricing is a big part of how I work. Package prices and add-ons are listed on
        the{' '}
        <Link href="/packages" className={linkCls}>
          packages page
        </Link>
        . The total shown when you build a package is an estimate until we confirm the details, and
        your contract sets out the final price.
      </p>
      <p>
        No hidden fees. Anything that could change the price, such as travel outside the areas I
        regularly work in or extra images you choose to add after your preview gallery, is agreed
        with you before you pay for it. Prices are in Canadian dollars and{' '}
        <Placeholder id="P5">whether prices include or exclude GST</Placeholder>.
      </p>
      <p>Payment is by e-transfer, cash or cheque, as set out in your contract.</p>
    </LegalSection>

    <LegalSection id="vouchers" title="Vouchers">
      <p>
        Vouchers, such as the referral vouchers I send to people who refer someone to me, work like
        this:
      </p>
      <LegalList>
        <li>
          <Term>Single use.</Term> Each voucher can be used once, on one session. One voucher per
          session.
        </li>
        <li>
          <Term>Expiry.</Term> Each voucher has an expiry date, which I give you with the code.
          Referral vouchers currently expire on {referralExpiry}. A voucher can&apos;t be used after
          it expires.
        </li>
        <li>
          <Term>Transferable.</Term> You can give your voucher to someone else at any time before it
          expires. Just email me and tell me who&apos;ll be using it, and I&apos;ll put it in their
          name.
        </li>
        <li>
          <Term>No cash value.</Term> A voucher can&apos;t be exchanged for cash, and if it&apos;s
          worth more than the session price, the difference isn&apos;t paid out.
        </li>
        <li>
          <Term>Referral vouchers</Term> are issued to the person named as the referrer on a booking
          request, and sent to them{' '}
          <Placeholder id="P6">
            when a referral voucher is sent: on the request, or once the referred session is booked
          </Placeholder>
          .
        </li>
      </LegalList>
      <LegalSubheading>How to redeem a voucher</LegalSubheading>
      <p>
        Request a booking on the site and enter your code in &ldquo;Have a voucher code?&rdquo; on
        the booking form. I&apos;ll confirm it with you by email, and take it off your session
        price.
      </p>
    </LegalSection>

    <LegalSection id="photos" title="Your photos">
      <p>
        How you and I can each use the photos from your session is set out in your contract. Once
        your final gallery is delivered, you can download, print, share and keep your photos as your
        contract allows.
      </p>
      <p>
        You can ask me to take down your gallery at any time. See the{' '}
        <Link href="/privacy#photos" className={linkCls}>
          privacy policy
        </Link>{' '}
        for how long galleries are kept.
      </p>
      <p>
        Private gallery links and passwords are for you and the people you choose to share them
        with. Please keep them to yourself otherwise.
      </p>
    </LegalSection>

    <LegalSection id="site" title="Using this site">
      <p>
        The photos, writing, logo and design on this site belong to Evryday Archive Co, or to the
        people credited for them. Please don&apos;t copy, reuse or republish them without asking
        first. Sharing a link to a page is always fine.
      </p>
      <p>
        Please don&apos;t misuse the site: no spam or automated submissions, no attempts to get into
        galleries or parts of the site that aren&apos;t yours, and nothing that would break it for
        other people.
      </p>
      <p>
        I work to keep the information on the site accurate and up to date, but things like
        availability and packages can change. Links to other sites, such as Instagram, are there for
        convenience, and I&apos;m not responsible for what&apos;s on them.
      </p>
    </LegalSection>

    <LegalSection id="liability" title="Limits of liability">
      <p>I&apos;ll always do my best for you. Here&apos;s what happens if something goes wrong:</p>
      <LegalList>
        <li>
          The website is provided as it is. I can&apos;t promise it will always be available or free
          of errors.
        </li>
        <li>
          For a session, what happens if I can&apos;t deliver (for example, because of illness, an
          emergency or equipment failure) is covered by your contract. Unless your contract says
          otherwise, the most I&apos;m responsible for is the amount you paid me for that session.
        </li>
        <li>
          I&apos;m not responsible for indirect losses, such as lost profits or missed
          opportunities, that come from using the site or from a session.
        </li>
      </LegalList>
      <p>
        Nothing in these terms takes away any rights you have under the law that can&apos;t be
        signed away, including consumer protection law in British Columbia.
      </p>
    </LegalSection>

    <LegalSection id="law" title="Governing law">
      <p>
        These terms are governed by the laws of British Columbia and the federal laws of Canada that
        apply there. If we ever have a dispute, I&apos;d like to talk it through with you first. If
        that doesn&apos;t work, it will be handled by the courts of British Columbia.
      </p>
    </LegalSection>

    <LegalSection id="changes" title="Changes to these terms">
      <p>
        I may update these terms from time to time. When I do, I&apos;ll post the new version here
        and change the effective date at the top. Changes don&apos;t affect a contract you&apos;ve
        already signed.
      </p>
    </LegalSection>

    <LegalSection id="contact" title="Contact">
      <p>
        Questions about these terms: {mailto}.
        <br />
        Evryday Archive Co, operated by Reed McIlwain, British Columbia, Canada.
      </p>
    </LegalSection>
  </LegalPage>
);

export default TermsPage;
