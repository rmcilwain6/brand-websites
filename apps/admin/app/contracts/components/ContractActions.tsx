'use client';

import type { ContractStatus } from '@repo/core/documents/contract';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useToast } from '../../components/Toaster';
import { errorMessage, requestJson } from '../../lib/client-request';
import { dangerButton, primaryButton, secondaryButton } from './contract-display';
import CreateContractButton from './CreateContractButton';

const ACTIONS = {
  SIGNED: {
    label: 'Mark as signed',
    question: 'Has everyone signed it?',
    confirm: 'Yes, mark as signed',
    done: 'Marked as signed.',
    button: primaryButton
  },
  VOID: {
    label: 'Void',
    question: 'Void this contract? This can’t be undone. It stays on record.',
    confirm: 'Yes, void it',
    done: 'Contract voided.',
    button: dangerButton
  }
} as const;
type Action = keyof typeof ACTIONS;

/** What can be done with a contract once it's been sent. */
const ContractActions = ({
  contractId,
  status
}: {
  contractId: string;
  status: Exclude<ContractStatus, 'DRAFT'>;
}) => {
  const router = useRouter();
  const { addToast } = useToast();
  const [asking, setAsking] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);

  const available: Action[] =
    status === 'SENT' ? ['SIGNED', 'VOID'] : status === 'SIGNED' ? ['VOID'] : [];

  const run = async (action: Action) => {
    setBusy(true);
    try {
      await requestJson(`/api/contracts/${contractId}`, 'PATCH', { status: action });
      addToast(ACTIONS[action].done, 'success');
      router.refresh();
    } catch (error) {
      addToast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
      setAsking(null);
    }
  };

  if (asking) {
    const action = ACTIONS[asking];
    return (
      <div role="group" aria-label={action.label} className="flex flex-col gap-2">
        <p className="text-sm text-slate-700">{action.question}</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => run(asking)}
            disabled={busy}
            className={action.button}
          >
            {busy ? 'Saving…' : action.confirm}
          </button>
          <button
            type="button"
            onClick={() => setAsking(null)}
            disabled={busy}
            className={secondaryButton}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {available.map((action) => (
        <button
          key={action}
          type="button"
          onClick={() => setAsking(action)}
          className={ACTIONS[action].button}
        >
          {ACTIONS[action].label}
        </button>
      ))}
      <CreateContractButton source={{ duplicateOf: contractId }} label="Duplicate" />
    </div>
  );
};

export default ContractActions;
