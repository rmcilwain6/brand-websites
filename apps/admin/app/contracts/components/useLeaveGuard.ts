'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

const MESSAGE = 'Some changes haven’t been saved. Leave anyway?';

/**
 * Stops unsaved changes from being lost. Closing or reloading the tab shows the browser's own
 * warning. Following a link in the admin saves first, and asks only if that didn't work.
 */
export const useLeaveGuard = (unsaved: boolean, saveNow: () => Promise<boolean>) => {
  const router = useRouter();
  const latest = useRef({ unsaved, saveNow });
  latest.current = { unsaved, saveNow };

  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (!latest.current.unsaved) return;
      e.preventDefault();
      e.returnValue = '';
    };

    const click = async (e: MouseEvent) => {
      if (!latest.current.unsaved || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.('a');
      if (!link || link.target || link.origin !== window.location.origin) return;
      // Files, such as the PDF, don't leave the page.
      if (link.pathname.startsWith('/api/') || link.pathname === window.location.pathname) return;

      e.preventDefault();
      const { pathname, search, hash } = link;
      if ((await latest.current.saveNow()) || window.confirm(MESSAGE)) {
        router.push(pathname + search + hash);
      }
    };

    window.addEventListener('beforeunload', beforeUnload);
    // Before React's own handlers, so Next's <Link> sees that the click is taken care of.
    window.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('click', click, true);
    };
  }, [router]);
};
