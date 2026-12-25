import { loadBusinessProfile } from '../lib/business-profile';
import { loadInvoiceCounters } from '../lib/invoice-counters';
import { requireAdminPage } from '../lib/require-admin-page';
import BusinessProfileForm from './components/BusinessProfileForm';
import InvoiceCountersForm from './components/InvoiceCountersForm';

export const dynamic = 'force-dynamic';

const SettingsPage = async () => {
  requireAdminPage();

  const [profile, counters] = await Promise.all([loadBusinessProfile(), loadInvoiceCounters()]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold text-slate-900">Settings</h1>
      <BusinessProfileForm initial={profile} />
      <InvoiceCountersForm counters={counters} />
    </div>
  );
};

export default SettingsPage;
