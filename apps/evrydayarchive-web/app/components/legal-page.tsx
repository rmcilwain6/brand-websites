import type { ReactNode } from 'react';

/**
 * Shared layout for the privacy policy and terms of service.
 *
 * Uses the same header, card and text classes as the FAQ, Process and Contact
 * pages, so the legal pages read as part of the site rather than a separate document.
 */

type LegalPageProps = {
  eyebrow: string;
  title: string;
  intro: ReactNode;
  effectiveDate: ReactNode;
  /** The plain-language summary shown in a card above the full text. */
  summary: ReactNode[];
  children: ReactNode;
};

export const LegalPage = ({
  eyebrow,
  title,
  intro,
  effectiveDate,
  summary,
  children
}: LegalPageProps) => (
  <main className="px-4 py-16 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-2xl">
      <header className="mb-12">
        <p className="mb-3 text-xs font-medium uppercase tracking-widest text-ink-faint">
          {eyebrow}
        </p>
        <h1 className="text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
          {title}
        </h1>
        <p className="mt-5 text-base leading-relaxed text-ink-muted">{intro}</p>
        <p className="mt-4 text-sm text-ink-faint">Effective {effectiveDate}</p>
      </header>

      <section
        aria-labelledby="summary-heading"
        className="mb-14 rounded-card border border-border bg-canvas p-6"
      >
        <h2
          id="summary-heading"
          className="mb-3 text-xs font-medium uppercase tracking-widest text-ink-faint"
        >
          The short version
        </h2>
        <ul className="space-y-3 text-sm leading-relaxed text-ink-muted">
          {summary.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </section>

      <div className="divide-y divide-border">{children}</div>
    </div>
  </main>
);

type LegalSectionProps = {
  id: string;
  title: string;
  children: ReactNode;
};

export const LegalSection = ({ id, title, children }: LegalSectionProps) => (
  <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24 py-8">
    <h2 id={`${id}-heading`} className="mb-4 text-xl font-semibold tracking-tight text-ink">
      {title}
    </h2>
    <div className="space-y-4 text-base leading-relaxed text-ink-muted">{children}</div>
  </section>
);

export const LegalSubheading = ({ children }: { children: ReactNode }) => (
  <h3 className="pt-2 text-base font-medium text-ink">{children}</h3>
);

export const LegalList = ({ children }: { children: ReactNode }) => (
  <ul className="list-disc space-y-2 pl-5 marker:text-ink-faint">{children}</ul>
);

/** Bold label at the start of a list item, matching the `strong` style in the FAQ. */
export const Term = ({ children }: { children: ReactNode }) => (
  <strong className="font-medium text-ink">{children}</strong>
);

/**
 * A fact Reed still needs to confirm. Each one has an id (P1, P2, …) that matches an
 * entry in LEGAL_REVIEW.md. Remove the component once the value is filled in; nothing
 * that renders one should go live.
 */
export const Placeholder = ({ id, children }: { id: string; children: ReactNode }) => (
  <strong className="font-medium text-accent-text" data-placeholder={id}>
    [{id}: {children}]
  </strong>
);

export const linkCls =
  'font-medium text-ink underline underline-offset-2 focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

export const CONTACT_EMAIL = 'reed@evrydayarchive.co';
