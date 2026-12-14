import { cn } from '../lib/cn';

const linkCls =
  'underline underline-offset-2 transition-colors duration-fast hover:text-ink focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

/**
 * The line by a form's submit button that links to the terms and privacy policy.
 * Links open in a new tab so following one doesn't lose what's been typed into the form.
 */
export const FormLegalNote = ({ className }: { className?: string }) => (
  <p className={cn('text-[13px] leading-relaxed text-ink-soft', className)}>
    By sending this, you agree to the{' '}
    <a href="/terms" target="_blank" rel="noopener noreferrer" className={linkCls}>
      Terms
    </a>{' '}
    and acknowledge the{' '}
    <a href="/privacy" target="_blank" rel="noopener noreferrer" className={linkCls}>
      Privacy Policy
    </a>
    .
  </p>
);
