import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createAutosaver, type SaveState } from './autosave';

/** A save that finishes when told to. */
const controlledSave = () => {
  const calls: { value: string; finish: () => void; fail: () => void }[] = [];
  const save = (value: string) =>
    new Promise<void>((resolve, reject) => {
      calls.push({ value, finish: resolve, fail: () => reject(new Error('offline')) });
    });
  return { calls, save };
};

describe('createAutosaver', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const setup = () => {
    const { calls, save } = controlledSave();
    const states: SaveState[] = [];
    const saver = createAutosaver({ save, delayMs: 500, onState: (s) => states.push(s) });
    return { calls, states, saver };
  };

  it('waits for a pause, then saves the newest value once', async () => {
    const { calls, saver, states } = setup();
    saver.schedule('a');
    await vi.advanceTimersByTimeAsync(400);
    saver.schedule('ab');
    await vi.advanceTimersByTimeAsync(400);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(100);
    expect(calls.map((c) => c.value)).toEqual(['ab']);
    calls[0].finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(states.at(-1)).toBe('saved');
    expect(saver.hasUnsaved()).toBe(false);
  });

  it('never overlaps requests, and sends an edit made during a save after it', async () => {
    const { calls, saver, states } = setup();
    saver.schedule('first');
    const flushed = saver.flush();
    saver.schedule('second');
    await vi.advanceTimersByTimeAsync(5000);
    expect(calls).toHaveLength(1);

    calls[0].finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.map((c) => c.value)).toEqual(['first', 'second']);
    expect(states).not.toContain('saved');

    calls[1].finish();
    expect(await flushed).toBe(true);
    expect(states.at(-1)).toBe('saved');
  });

  it('keeps a failed value and sends it on the next flush', async () => {
    const { calls, saver, states } = setup();
    saver.schedule('a');
    const first = saver.flush();
    calls[0].fail();
    expect(await first).toBe(false);
    expect(states.at(-1)).toBe('failed');
    expect(saver.hasUnsaved()).toBe(true);

    const second = saver.flush();
    calls[1].finish();
    expect(await second).toBe(true);
    expect(calls[1].value).toBe('a');
  });

  it('has nothing to do when nothing changed', async () => {
    const { calls, saver } = setup();
    expect(await saver.flush()).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
