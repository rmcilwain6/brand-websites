import { describe, expect, it } from 'vitest';

import { unprintableProblem } from './font-coverage';

describe('unprintableProblem', () => {
  it('accepts what the fonts can print, wherever it sits', () => {
    expect(
      unprintableProblem({ name: 'Zoë Łukasz', lines: ['Nguyễn Thị Hòa', { a: '“Hi”\n$5 – ok' }] })
    ).toBeNull();
  });

  it('names letters and accents the fonts are missing', () => {
    expect(unprintableProblem(['李 Example'])).toContain('李');
    expect(unprintableProblem([{ deep: { name: 'k\u0313' } }])).toContain('\u0313');
  });
});
