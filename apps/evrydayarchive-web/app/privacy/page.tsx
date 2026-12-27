import type { Metadata } from 'next';
import Link from 'next/link';

import {
  CONTACT_EMAIL,
  LegalList,
  LegalPage,
  LegalSection,
  LegalSubheading,
  Term,
  linkCls
} from '../components/legal-page';

export const metadata: Metadata = {
  title: 'Privacy Policy | Evryday Archive Co',
  description:
    'What Evryday Archive Co collects when you book, apply or get in touch, why, who helps handle it, and how to see, change or delete it.',
  alternates: { canonical: '/privacy' }
};

const mailto = (
  <a href={`mailto:${CONTACT_EMAIL}`} className={linkCls}>
    {CONTACT_EMAIL}
  </a>
);

const PrivacyPage = () => (
  <LegalPage
    eyebrow="Privacy"
    title="Privacy policy"
    intro={
      <>
        This is how Evryday Archive Co handles your personal information: what I collect, why, who
        helps me look after it, and what you can ask me to do with it. It&apos;s written to be read,
        not skimmed past. If anything is unclear, email me at {mailto}.
      </>
    }
    effectiveDate="January 1, 2027"
    summary={[
      <>
        I collect what you type into the forms on this site, plus basic analytics about how the site
        is used. I use it to reply to you, plan and deliver your session, and run the business.
      </>,
      <>
        I don&apos;t sell your information. A few service providers store or process it for me
        (hosting, database, email, photo galleries and analytics). Some of them are in the United
        States.
      </>,
      <>
        If someone named you on a booking form, for example as the person who referred them, I have
        your name and whatever contact detail they gave me. You can ask me to delete it.
      </>,
      <>
        You can ask to see, correct or delete your information, or withdraw your consent, any time
        by emailing {mailto}.
      </>,
      <>
        If you&apos;re in a photo I&apos;ve shared and want it taken down, for any reason, just ask.
        The one exception is a published Passion Projects feature, which its subject approves first
        and which is meant to stay up.
      </>
    ]}
  >
    <LegalSection id="who" title="Who's responsible">
      <p>
        Evryday Archive Co is a sole proprietorship run by Reed McIlwain in British Columbia,
        Canada. When this policy says &ldquo;I&rdquo; or &ldquo;me&rdquo;, that&apos;s who it means.
        I&apos;m responsible for the personal information the business collects, and I&apos;m the
        person to contact about anything in this policy.
      </p>
      <p>
        This policy is written for British Columbia&apos;s{' '}
        <em>Personal Information Protection Act</em> (PIPA). Because some of the services I use
        store information outside Canada, the federal{' '}
        <em>Personal Information Protection and Electronic Documents Act</em> (PIPEDA) may also
        apply when information crosses a border.
      </p>
    </LegalSection>

    <LegalSection id="what" title="What I collect">
      <p>
        Most of what I have is what you choose to give me. Here&apos;s what each form on the site
        asks for. Anything marked optional, you can leave blank.
      </p>

      <LegalSubheading>Booking request form</LegalSubheading>
      <p>
        This is the form on the{' '}
        <Link href="/book" className={linkCls}>
          booking page
        </Link>{' '}
        and on the{' '}
        <Link href="/passion-projects" className={linkCls}>
          Passion Projects
        </Link>{' '}
        page. It collects:
      </p>
      <LegalList>
        <li>
          <Term>Your session details:</Term> where you&apos;d like the session (required), location
          ideas (optional), a preferred date (required) and a preferred time (optional).
        </li>
        <li>
          <Term>Your contact details:</Term> your name and email address (required), and your phone
          number (optional).
        </li>
        <li>
          <Term>The package you picked:</Term> the package, any add-ons, and the estimated total
          shown to you.
        </li>
        <li>
          <Term>A few optional extras:</Term> how you heard about me, the name of anyone who
          referred you and how to reach them, a voucher code, and any notes you want to add.
        </li>
      </LegalList>
      <p>
        Booking requests are saved in my database and emailed to me. You also get a confirmation
        email.
      </p>

      <LegalSubheading>Passion Projects application</LegalSubheading>
      <p>
        If you choose to apply to be featured, the booking form also asks what you&apos;re working
        on (required), more about it, a link such as your Instagram or website, and who else is
        involved (all optional). You also confirm that you understand what a featured session
        involves. I save the time you confirmed and which version of that wording you saw, so
        it&apos;s clear what you agreed to.
      </p>
      <p>
        If you&apos;re featured, the session includes an interview that I record as audio only (no
        video), and I write a feature built around what you tell me. You read the feature before it
        goes live. It&apos;s published on this website and shared on Instagram, and may later appear
        in print. The audio recording is stored in my Google Workspace account and deleted within a
        year after the feature is published, or once it&apos;s clear it won&apos;t go ahead. I turn
        it into text with software on my own device, and don&apos;t send it to a transcription
        service. Features are for people 19 and older.
      </p>

      <LegalSubheading>Contact form</LegalSubheading>
      <p>
        The{' '}
        <Link href="/contact" className={linkCls}>
          contact form
        </Link>{' '}
        asks for your name, email address and message (required), and where you&apos;re based
        (optional). It isn&apos;t saved in my database. It&apos;s sent to me as an email, and you
        get a confirmation email.
      </p>

      <LegalSubheading>Earlier email signups</LegalSubheading>
      <p>
        The site used to have an email signup for updates. It&apos;s gone now, but I still have the
        addresses people entered. I don&apos;t send anything to them, and I&apos;ll delete yours if
        you ask.
      </p>

      <LegalSubheading>Private galleries</LegalSubheading>
      <p>
        When someone enters a password to open a private gallery, I record whether it was correct,
        the time, the IP address and the browser&apos;s user agent (its name and version). This is
        to stop people guessing passwords. After a correct password, your browser keeps a cookie so
        you don&apos;t have to enter it again on that gallery.
      </p>

      <LegalSubheading>When we work together</LegalSubheading>
      <p>
        Once you book, I also keep your signed session contract, your payment and invoice records,
        and the messages we send each other by email, text or Instagram. And, of course, the photos
        from your session. I prepare contracts and invoices in the site&apos;s private admin, so
        their details are stored in my database, and I keep copies in Google Drive. Contracts are
        signed using OpenSign, an e-signature service.
      </p>

      <LegalSubheading>Collected automatically</LegalSubheading>
      <p>
        Like most websites, this one collects some information about your visit without you typing
        anything. See{' '}
        <a href="#cookies" className={linkCls}>
          Cookies and analytics
        </a>{' '}
        below.
      </p>
    </LegalSection>

    <LegalSection id="others" title="Information about other people">
      <p>Some fields on the booking form ask about someone other than the person filling it in:</p>
      <LegalList>
        <li>
          <Term>Referrals.</Term> &ldquo;Did someone send you my way?&rdquo; asks for the name of
          the person who referred you and, optionally, how to reach them (an Instagram handle, email
          or phone number, whatever you type). If you name someone, I create a referral voucher for
          them and use that contact detail to send them their code. I store their name, the contact
          detail you gave, the voucher, and which booking named them.
        </li>
        <li>
          <Term>Others involved.</Term> The Passion Projects application asks who else is involved
          in what you do, such as bandmates, staff or a partner. I use this only to plan the
          session.
        </li>
      </LegalList>
      <p>
        If you fill in either field, please only share details you think the other person would be
        comfortable with you passing on.
      </p>
      <p>
        If you&apos;ve been named on someone&apos;s booking and would rather I didn&apos;t keep your
        details, email {mailto}. I&apos;ll delete your contact details and, if you&apos;d like, the
        voucher too. If you have a voucher you still want to use, I&apos;ll keep only what I need to
        honour it.
      </p>
    </LegalSection>

    <LegalSection id="why" title="Why I collect it">
      <LegalList>
        <li>To reply to your questions and booking requests.</li>
        <li>To plan, book and deliver your session, including your gallery.</li>
        <li>
          To prepare your contract and invoices, take payment, and keep business and tax records.
        </li>
        <li>
          To review Passion Projects applications and, if you&apos;re featured, write and publish
          your feature.
        </li>
        <li>To create, send and redeem vouchers, and to thank the people who referred you.</li>
        <li>To keep private galleries secure.</li>
        <li>To understand how the site is used, so I can improve it.</li>
      </LegalList>
      <p>
        I won&apos;t use your information for something unrelated to these without asking you first,
        unless the law requires or allows it.
      </p>
    </LegalSection>

    <LegalSection id="cookies" title="Cookies and analytics">
      <p>This site uses a small number of tools that run in your browser:</p>
      <LegalList>
        <li>
          <Term>Vercel Web Analytics</Term> counts page visits and tells me things like which pages
          are popular, which site sent you, and roughly what country and type of device you&apos;re
          on. It doesn&apos;t use cookies, and it isn&apos;t used to identify you. It isn&apos;t
          used on private gallery pages.
        </li>
        <li>
          <Term>Vercel Speed Insights</Term> measures how quickly pages load on real devices, so I
          can fix slow ones. It doesn&apos;t use cookies, and it isn&apos;t used on private gallery
          pages.
        </li>
      </LegalList>
      <p>The site also stores a few things in your browser for its own use:</p>
      <LegalList>
        <li>
          <Term>Light or dark theme:</Term> if you switch themes, your choice is saved in your
          browser&apos;s local storage so the site remembers it.
        </li>
        <li>
          <Term>Private gallery access:</Term> after you enter a correct gallery password, a cookie
          keeps that gallery unlocked until you close your browser.
        </li>
      </LegalList>
      <p>
        The site&apos;s host, Vercel, also keeps standard server logs, such as IP addresses and the
        pages requested, to run and secure the site.
      </p>
      <p>
        There are no advertising trackers on this site. You can block or delete cookies in your
        browser settings, and the site still works, though you&apos;d need to enter a gallery
        password again.
      </p>
    </LegalSection>

    <LegalSection id="providers" title="Who helps me handle it">
      <p>
        I don&apos;t sell or rent your personal information. I share it only with the service
        providers that run parts of the business for me, and only what they need to do that job:
      </p>
      <LegalList>
        <li>
          <Term>Vercel</Term> hosts the website and provides Web Analytics and Speed Insights.
        </li>
        <li>
          <Term>Neon</Term> hosts the database where booking requests, contract and invoice details,
          vouchers, earlier email signups and private gallery access logs are stored.
        </li>
        <li>
          <Term>Resend</Term> sends the site&apos;s emails, such as booking confirmations, contact
          form messages and voucher codes.
        </li>
        <li>
          <Term>Pixieset</Term> hosts the online galleries I use to deliver photos to clients. It
          asks everyone who opens one for their email address, and I can see those addresses.
        </li>
        <li>
          <Term>Cloudinary</Term> stores and serves the photos on this site, including its private
          galleries.
        </li>
        <li>
          <Term>Meta</Term> runs Instagram, where Passion Projects features and some photos are
          shared, and where we might message each other.
        </li>
        <li>
          <Term>OpenSign</Term> is used to send and sign session contracts.
        </li>
        <li>
          <Term>Google</Term> runs my email, including {CONTACT_EMAIL}, so it handles the emails we
          send each other and anything attached to them. Google Drive and Google Sheets store copies
          of my contracts, invoices and business records, and Passion Projects interview recordings.
        </li>
      </LegalList>
      <p>
        Vercel, Neon, Resend, Cloudinary, Meta and Google are based in the United States, and my
        database is hosted in the western United States. Pixieset is based in Vancouver, but may
        store photos and email addresses outside Canada. OpenSign doesn&apos;t say where it stores
        signed documents, so contracts may also be stored outside Canada. That means your
        information may be stored or processed outside Canada, where it&apos;s subject to the laws
        of the country it&apos;s in, and authorities there may be able to access it.
      </p>
      <p>
        I may also share information if the law requires it, or to protect the business or
        someone&apos;s safety.
      </p>
    </LegalSection>

    <LegalSection id="photos" title="Photos and galleries">
      <p>
        I deliver photos through Pixieset galleries, which need an email address and a password to
        open. A preview gallery is open for 14 days and a final gallery for 30 days, so please
        download your photos before it closes. Closing a gallery hides it, but doesn&apos;t delete
        it: I may keep the photos in my Pixieset account and on my own drives afterwards. You can
        ask me to reopen a gallery, but I can&apos;t promise the photos will still be there.
      </p>
      <p>
        Galleries on this website are separate, and stay up indefinitely, at my discretion. If
        you&apos;d like any gallery taken down or deleted, email {mailto} and I&apos;ll remove it.
      </p>
      <p>
        Your session contract says I may use photos from your session in my portfolio, on this
        website, on social media and to promote the business. If you&apos;d rather I didn&apos;t,
        tell me in writing before the session and I won&apos;t. It doesn&apos;t change your session
        or its price. You can also change your mind later and ask me to take a photo down. Published
        Passion Projects features work differently, as described below. For more on how the photos
        can be used, see the{' '}
        <Link href="/terms" className={linkCls}>
          terms of service
        </Link>
        .
      </p>

      <LegalSubheading>If you&apos;re in a photo but didn&apos;t book the session</LegalSubheading>
      <p>
        Some sessions, like weddings and events, include people who aren&apos;t my client, such as
        guests, family members and children. The person who booked the session agrees to it, and
        photos of the people around them can end up in the client&apos;s gallery.
      </p>
      <p>
        If you&apos;re in a photo I&apos;ve shared publicly, on this website, on Instagram or
        anywhere else, and you&apos;d like it taken down, email {mailto}. You don&apos;t need to
        give a reason. Photos in a published Passion Projects feature are covered under{' '}
        <a href="#features" className={linkCls}>
          {' '}
          Published features{' '}
        </a>{' '}
        instead. If the photo is of your child (under 19), I&apos;ll take it down as soon as you
        ask.
      </p>
    </LegalSection>

    <LegalSection id="young-people" title="People under 19">
      <p>
        I don&apos;t use photos in which someone under 19 can be recognized in my portfolio or to
        promote the business unless their parent or guardian has agreed in writing. When young
        people may be photographed at an event, I ask the organizer to collect a signed consent form
        from a parent or guardian first.
      </p>
    </LegalSection>

    <LegalSection id="features" title="Published features">
      <p>
        If a Passion Projects feature is about you, you read it and approve it before it&apos;s
        published. After that, it&apos;s meant to stay published long term, and it may also appear
        in print. I&apos;ll still correct mistakes you point out, and take down social media posts
        that show you if you ask. If there&apos;s a serious reason to change or remove part of a
        feature, such as someone&apos;s safety, email {mailto} and I&apos;ll consider it. I
        can&apos;t recall printed copies, or copies other people have saved or shared. This
        doesn&apos;t limit your rights under BC privacy law.
      </p>
    </LegalSection>

    <LegalSection id="retention" title="How long I keep it">
      <LegalList>
        <li>
          <Term>Clients:</Term> booking details, contracts, invoices and payment records are kept
          for six years after the end of the tax year they relate to, because that&apos;s how long
          business and tax records need to be kept in Canada. After that, I delete them.
        </li>
        <li>
          <Term>Requests that don&apos;t become a booking:</Term> deleted within two years of your
          last contact with me.
        </li>
        <li>
          <Term>Vouchers and referrals:</Term> kept with the booking they came from, and for at
          least a year after the voucher is used or expires, in case there&apos;s a question about
          it.
        </li>
        <li>
          <Term>Earlier email signups:</Term> kept until I delete the list or you ask me to remove
          you.
        </li>
        <li>
          <Term>Private gallery access logs:</Term> kept for up to 12 months.
        </li>
        <li>
          <Term>Passion Projects interview recordings:</Term> deleted within a year after the
          feature is published, or once it&apos;s clear the feature won&apos;t go ahead.
        </li>
        <li>
          <Term>Pixieset galleries:</Term> open for 14 days (preview) or 30 days (final). I may keep
          the photos, and the email addresses used to open the gallery, after it closes, unless you
          ask me to delete them.
        </li>
        <li>
          <Term>Galleries on this website:</Term> kept indefinitely, as described above, unless you
          ask me to remove yours.
        </li>
      </LegalList>
      <p>
        If I use your information to make a decision about you (for example, whether to feature your
        Passion Project), I keep it for at least a year afterwards, as BC law requires, so you have
        a chance to ask about it.
      </p>
    </LegalSection>

    <LegalSection id="security" title="Keeping it safe">
      <p>
        I take reasonable steps to protect your information. Only I can get into the admin tools
        where bookings are kept, private galleries are password-protected, and gallery passwords are
        stored in a scrambled (hashed) form, not as plain text. No system is perfectly secure, but
        if something ever goes wrong in a way that puts you at risk, I&apos;ll tell you.
      </p>
    </LegalSection>

    <LegalSection id="rights" title="Your rights">
      <p>You can ask me to:</p>
      <LegalList>
        <li>
          show you the personal information I have about you, and tell you how it&apos;s been used
          and who it&apos;s been shared with;
        </li>
        <li>correct anything that&apos;s wrong;</li>
        <li>delete your information; or</li>
        <li>stop using it for something you agreed to before, such as using your photos.</li>
      </LegalList>
      <p>
        Email {mailto}. I may need to confirm who you are before I share anything. I&apos;ll reply
        as soon as I can, and within 30 business days. If I have to keep some information (for
        example, tax records), or withdrawing consent means I can&apos;t deliver something
        you&apos;ve booked, I&apos;ll explain why.
      </p>
      <p>
        If you&apos;re not happy with how I&apos;ve handled a request, you can contact the{' '}
        <a
          href="https://www.oipc.bc.ca/"
          target="_blank"
          rel="noopener noreferrer"
          className={linkCls}
        >
          Office of the Information and Privacy Commissioner for British Columbia
        </a>
        .
      </p>
    </LegalSection>

    <LegalSection id="changes" title="Changes to this policy">
      <p>
        If I change this policy, I&apos;ll update it here and change the effective date at the top.
        If a change affects how I use information you&apos;ve already given me in a significant way,
        I&apos;ll let you know by email before it takes effect, where I have your email address.
      </p>
    </LegalSection>

    <LegalSection id="contact" title="Contact">
      <p>
        Questions, requests or concerns about your privacy: {mailto}.
        <br />
        Evryday Archive Co, operated by Reed McIlwain, British Columbia, Canada.
      </p>
    </LegalSection>
  </LegalPage>
);

export default PrivacyPage;
