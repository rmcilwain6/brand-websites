'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useToast } from '../../components/Toaster';
import { errorMessage, requestJson } from '../../lib/client-request';
import { primaryButton, secondaryButton } from './contract-display';

type Props = {
  /** What to start from. Empty for a blank contract. */
  source?: { bookingId?: string; duplicateOf?: string };
  label: string;
  primary?: boolean;
  /** Runs first; returning false stops. Used to save a draft before copying it. */
  before?: () => Promise<boolean>;
};

/** Creates a draft contract and opens it. */
const CreateContractButton = ({ source = {}, label, primary, before }: Props) => {
  const router = useRouter();
  const { addToast } = useToast();
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      if (before && !(await before())) {
        setBusy(false);
        return;
      }
      const { id } = await requestJson<{ id: string }>('/api/contracts', 'POST', source);
      // Stays busy until the new page opens, so a second click can't make another draft.
      router.push(`/contracts/${id}`);
    } catch (error) {
      addToast(errorMessage(error), 'error');
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={create}
      disabled={busy}
      className={`shrink-0 ${primary ? primaryButton : secondaryButton}`}
    >
      {busy ? 'Creating…' : label}
    </button>
  );
};

export default CreateContractButton;
