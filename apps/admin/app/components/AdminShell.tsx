'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useRef } from 'react';
import { ToastProvider } from './Toaster';

const navItems = [
  { label: 'Galleries', href: '/galleries' },
  { label: 'Packages', href: '/packages' },
  { label: 'Bookings', href: '/bookings' },
  { label: 'Contracts', href: '/contracts' },
  { label: 'Invoices', href: '/invoices' },
  { label: 'Vouchers', href: '/vouchers' },
  { label: 'Reviews', href: '/reviews' },
  { label: 'Availability', href: '/availability' },
  { label: 'Schedule', href: '/schedule' },
  { label: 'Settings', href: '/settings' }
];

export const AdminShell = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);

  // On small screens the current section can start out of sight.
  useEffect(() => {
    const current = nav.current?.querySelector<HTMLElement>('[aria-current]');
    if (nav.current && current) nav.current.scrollLeft = current.offsetLeft - 16;
  }, [pathname]);

  return (
    <ToastProvider>
      <div className="flex min-h-screen flex-col md:flex-row">
        {/* A scrolling strip across the top on small screens, a sidebar from md up. */}
        <aside className="flex items-center border-b border-slate-200 bg-slate-50 md:w-52 md:shrink-0 md:flex-col md:items-stretch md:border-b-0 md:border-r">
          <div className="hidden border-b border-slate-200 px-4 py-5 md:block">
            <span className="text-sm font-semibold tracking-wide text-slate-900">
              Evryday Admin
            </span>
          </div>

          <nav ref={nav} className="relative min-w-0 flex-1 overflow-x-auto px-2 py-2 md:py-4">
            <ul className="flex gap-0.5 md:block md:space-y-0.5">
              {navItems.map((item) => {
                const active = pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="shrink-0 border-l border-slate-200 px-2 py-2 md:border-l-0 md:border-t md:py-4">
            <form action="/api/logout" method="POST">
              <button
                type="submit"
                className="w-full rounded-md px-3 py-2 text-left text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                Log out
              </button>
            </form>
          </div>
        </aside>

        <main className="min-w-0 flex-1 overflow-auto">{children}</main>
      </div>
    </ToastProvider>
  );
};
