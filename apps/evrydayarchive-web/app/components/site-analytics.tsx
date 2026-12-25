'use client';

import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

import { isPrivateGalleryUrl } from '../lib/private-paths';

// Returning null from beforeSend drops the event, so private galleries are never reported.
const skipPrivateGalleries = <Event extends { url: string }>(event: Event): Event | null =>
  isPrivateGalleryUrl(event.url) ? null : event;

/** Client component because `beforeSend` is a function, which the server layout can't pass down. */
export const SiteAnalytics = () => (
  <>
    <Analytics beforeSend={skipPrivateGalleries} />
    <SpeedInsights beforeSend={skipPrivateGalleries} />
  </>
);
