export type SaveState = 'saved' | 'pending' | 'saving' | 'failed';

export type Autosaver<T> = {
  /** Saves `value` after a pause in typing. */
  schedule: (value: T) => void;
  /** Saves anything outstanding now. False if it couldn't be saved. */
  flush: () => Promise<boolean>;
  hasUnsaved: () => boolean;
};

/**
 * Saves one request at a time, always finishing with the newest value. An edit made while a save
 * is on its way is sent after it, so a slow, older request can't overwrite it. A failed value
 * stays unsaved until the next edit or flush.
 */
export const createAutosaver = <T>(options: {
  save: (value: T) => Promise<void>;
  onState: (state: SaveState, error?: unknown) => void;
  delayMs: number;
}): Autosaver<T> => {
  const { save, onState, delayMs } = options;
  let waiting: { value: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<boolean> | null = null;

  const run = async (): Promise<boolean> => {
    while (waiting) {
      const current = waiting;
      onState('saving');
      try {
        await save(current.value);
      } catch (error) {
        onState('failed', error);
        return false;
      }
      // Still the newest: nothing was typed while it saved.
      if (waiting === current) waiting = null;
    }
    onState('saved');
    return true;
  };

  const flush = (): Promise<boolean> => {
    clearTimeout(timer);
    if (running) return running;
    if (!waiting) return Promise.resolve(true);
    running = run().finally(() => {
      running = null;
    });
    return running;
  };

  return {
    schedule: (value) => {
      waiting = { value };
      clearTimeout(timer);
      if (!running) onState('pending');
      timer = setTimeout(() => void flush(), delayMs);
    },
    flush,
    hasUnsaved: () => waiting !== null
  };
};
