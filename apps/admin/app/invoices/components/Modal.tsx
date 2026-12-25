'use client';

import { type ReactNode, useEffect, useId, useRef } from 'react';

/** A native modal dialog: keeps focus inside, and closes with Escape unless `busy`. */
const Modal = ({
  title,
  busy = false,
  onClose,
  children
}: {
  title: string;
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      className="w-[min(30rem,calc(100vw-2rem))] rounded-lg border border-slate-200 bg-white p-6 text-slate-800 shadow-xl backdrop:bg-slate-900/40"
    >
      <h2 id={titleId} className="text-lg font-semibold text-slate-900">
        {title}
      </h2>
      {children}
    </dialog>
  );
};

export default Modal;
