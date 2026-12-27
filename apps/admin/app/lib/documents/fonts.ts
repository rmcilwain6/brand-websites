import { existsSync } from 'node:fs';
import path from 'node:path';

import { Font } from '@react-pdf/renderer';

/**
 * Plus Jakarta Sans, split by character range the way Fontsource publishes it. The Latin files are
 * shared with the voucher image. The others cover names like Łucja and Nguyễn.
 *
 * next.config.mjs copies these files into the PDF routes on Vercel. Update it if they move.
 */
const FONT_FILES: Record<string, { dir: string; subset: string }> = {
  'Plus Jakarta Sans': { dir: 'public/voucher-image', subset: 'latin' },
  'Plus Jakarta Sans Latin Ext': { dir: 'app/lib/documents/fonts', subset: 'latin-ext' },
  'Plus Jakarta Sans Vietnamese': { dir: 'app/lib/documents/fonts', subset: 'vietnamese' }
};

/** In order: a character missing from one font is taken from the next. */
export const FONT_STACK = Object.keys(FONT_FILES);

/** Next runs in apps/admin; tests can also run from the root of the repo. */
const adminRoot = (): string => {
  const here = process.cwd();
  const nested = path.join(here, 'apps/admin');
  return existsSync(path.join(nested, 'public/voucher-image')) ? nested : here;
};

/**
 * Words are never hyphenated. Long links and email addresses can still wrap, after punctuation
 * where possible, and without a hyphen that would look like part of the address.
 */
export const splitLongWord = (word: string): { string: string; hyphen: null }[] => {
  const parts = word.length > 28 ? word.match(/[^/.@_-]{1,16}[/.@_-]*|[/.@_-]+/gu) : null;
  return (parts ?? [word]).map((string) => ({ string, hyphen: null }));
};

let registered = false;

export const registerFonts = (): void => {
  if (registered) return;
  const root = adminRoot();
  for (const [family, { dir, subset }] of Object.entries(FONT_FILES)) {
    Font.register({
      family,
      fonts: [400, 700].map((fontWeight) => ({
        src: path.join(root, dir, `plus-jakarta-sans-${subset}-${fontWeight}-normal.woff`),
        fontWeight
      }))
    });
  }
  Font.registerHyphenationCallback(splitLongWord);
  registered = true;
};
