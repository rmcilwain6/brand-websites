import { describe, expect, it } from 'vitest';

import { isPrivateGalleryUrl } from './private-paths';

describe('isPrivateGalleryUrl', () => {
  it('matches private gallery URLs and paths', () => {
    expect(isPrivateGalleryUrl('https://www.evrydayarchive.co/private/abc')).toBe(true);
    expect(isPrivateGalleryUrl('https://www.evrydayarchive.co/private/abc?error=1')).toBe(true);
    expect(isPrivateGalleryUrl('/private/abc')).toBe(true);
  });

  it('leaves every other page alone', () => {
    expect(isPrivateGalleryUrl('https://www.evrydayarchive.co/')).toBe(false);
    expect(isPrivateGalleryUrl('https://www.evrydayarchive.co/portfolio/private')).toBe(false);
    expect(isPrivateGalleryUrl('https://www.evrydayarchive.co/privacy')).toBe(false);
  });
});
