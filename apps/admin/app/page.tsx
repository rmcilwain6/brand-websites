import { redirect } from 'next/navigation';

import { requireAdminPage } from './lib/require-admin-page';

const HomePage = () => {
  requireAdminPage();

  redirect('/galleries');
};

export default HomePage;
