import type { ReactNode } from 'react';

import { AdminShell } from '../components/AdminShell';
import { requireAdminPage } from '../lib/require-admin-page';

const ReviewsLayout = ({ children }: { children: ReactNode }) => {
  requireAdminPage();

  return <AdminShell>{children}</AdminShell>;
};

export default ReviewsLayout;
