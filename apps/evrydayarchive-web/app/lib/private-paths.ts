/**
 * Private gallery URLs contain the gallery's access token, so anything that reports page URLs
 * must skip them. Accepts a full URL or a path.
 */
export const isPrivateGalleryUrl = (url: string): boolean =>
  new URL(url, 'https://www.evrydayarchive.co').pathname.startsWith('/private/');
