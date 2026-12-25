export type SaveState = 'saved' | 'pending' | 'saving' | 'failed';

export type Autosaver<T> = {
  /** Records the newest value and saves it shortly after the last change. */
  change: (value: T) => void;
  /** Saves now if anything is waiting. Resolves to whether everything is saved. */
  flush: () => Promise<boolean>;
};

/**
 * Saves the newest value a moment after the last change. Only one save runs at a time, so an
 * older one can't land after a newer one, and changes made during a save go in the next one.
 * After a failure, the next change or flush tries again.
 */
export const createAutosaver = <T>({
  save,
  onState,
  delayMs = 800
}: {
  save: (value: T) => Promise<void>;
  onState: (state: SaveState, error?: unknown) => void;
  delayMs?: number;
}): Autosaver<T> => {
  let waiting: { value: T } | null = null;
  let running: Promise<boolean> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const run = async (): Promise<boolean> => {
    while (waiting) {
      const current: { value: T } = waiting;
      waiting = null;
      onState('saving');
      try {
        await save(current.value);
      } catch (error) {
        // Keep it for the next try, unless something newer came in.
        waiting ??= current;
        onState('failed', error);
        return false;
      }
    }
    onState('saved');
    return true;
  };

  const flush = async (): Promise<boolean> => {
    clearTimeout(timer);
    if (!running) {
      if (!waiting) return true;
      running = run().finally(() => {
        running = null;
      });
    }
    return running;
  };

  return {
    change: (value) => {
      waiting = { value };
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), delayMs);
      if (!running) onState('pending');
    },
    flush
  };
};
