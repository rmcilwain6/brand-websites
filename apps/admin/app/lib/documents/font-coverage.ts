/**
 * The characters in the font files that fonts.ts registers, as [first, last] code points.
 * Anything else would print as garbage, so `clean` in parts.tsx replaces it.
 */
export const COVERED_RANGES: readonly (readonly [number, number])[] = [
  [0x000a, 0x000a],
  [0x0020, 0x007e],
  [0x00a0, 0x00ac],
  [0x00ae, 0x0148],
  [0x014a, 0x017e],
  [0x018f, 0x018f],
  [0x0192, 0x0192],
  [0x01a0, 0x01a1],
  [0x01af, 0x01b0],
  [0x01c4, 0x01cc],
  [0x01e6, 0x01e7],
  [0x01ea, 0x01eb],
  [0x01fa, 0x021b],
  [0x022a, 0x022d],
  [0x0230, 0x0233],
  [0x0237, 0x0237],
  [0x0259, 0x0259],
  [0x02c6, 0x02c7],
  [0x02da, 0x02da],
  [0x02dc, 0x02dd],
  [0x0300, 0x0301],
  [0x0303, 0x0304],
  [0x0308, 0x0309],
  [0x0323, 0x0323],
  [0x1e08, 0x1e09],
  [0x1e0c, 0x1e0f],
  [0x1e14, 0x1e17],
  [0x1e1c, 0x1e1d],
  [0x1e20, 0x1e21],
  [0x1e24, 0x1e25],
  [0x1e2a, 0x1e2b],
  [0x1e2e, 0x1e2f],
  [0x1e36, 0x1e37],
  [0x1e3a, 0x1e3b],
  [0x1e42, 0x1e49],
  [0x1e4c, 0x1e53],
  [0x1e5a, 0x1e5b],
  [0x1e5e, 0x1e69],
  [0x1e6c, 0x1e6f],
  [0x1e78, 0x1e7b],
  [0x1e80, 0x1e85],
  [0x1e8e, 0x1e8f],
  [0x1e92, 0x1e93],
  [0x1e97, 0x1e97],
  [0x1e9e, 0x1e9e],
  [0x1ea0, 0x1ef9],
  [0x2002, 0x2002],
  [0x2009, 0x2009],
  [0x200b, 0x200b],
  [0x2013, 0x2014],
  [0x2018, 0x201a],
  [0x201c, 0x201e],
  [0x2020, 0x2020],
  [0x2022, 0x2022],
  [0x2026, 0x2026],
  [0x2032, 0x2033],
  [0x2039, 0x203a],
  [0x2044, 0x2044],
  [0x20a1, 0x20a1],
  [0x20a3, 0x20a4],
  [0x20a6, 0x20ae],
  [0x20b1, 0x20b5],
  [0x20b8, 0x20ba],
  [0x20bc, 0x20bf],
  [0x2113, 0x2113],
  [0x2122, 0x2122],
  [0x2191, 0x2191],
  [0x2193, 0x2193],
  [0x2212, 0x2212],
  [0x2215, 0x2215]
];

export const isCovered = (character: string): boolean => {
  const code = character.codePointAt(0) ?? 0;
  return COVERED_RANGES.some(([first, last]) => code >= first && code <= last);
};

/**
 * What to tell Reed when a document holds letters the fonts can't print, or null when it's fine.
 * A name that prints wrong on a contract is worse than one that won't send yet. Pass any value;
 * every string inside it is checked.
 */
export const unprintableProblem = (value: unknown): string | null => {
  const missing = new Set<string>();
  const visit = (item: unknown): void => {
    if (typeof item === 'string') {
      for (const character of item.normalize('NFC')) {
        if (!/[\p{C}\s]/u.test(character) && !isCovered(character)) missing.add(character);
      }
    } else if (item && typeof item === 'object') {
      Object.values(item).forEach(visit);
    }
  };
  visit(value);
  // A combining accent needs something to sit on, or it can't be seen in the message.
  const shown = [...missing].slice(0, 10).map((c) => (/\p{M}/u.test(c) ? `\u25cc${c}` : c));
  return shown.length > 0
    ? `Characters the PDF can\u2019t print: ${shown.join(' ')}. Use a different spelling`
    : null;
};
