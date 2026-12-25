import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type SaveState, createAutosaver } from './autosaver';

/** Saves that finish only when told to. */
const setup = () => {
  const calls: { value: string; finish: () => void; fail: () => void }[] = [];
  const states: SaveState[] = [];
  const saver = createAutosaver<string>({
    save: (value) =>
      new Promise((resolve, reject) => {
        calls.push({ value, finish: resolve, fail: () => reject(new Error('offline')) });
      }),
    onState: (state) => states.push(state),
    delayMs: 500
  });
  return { calls, states, saver, saved: () => calls.map((c) => c.value) };
};
const settle = () => vi.advanceTimersByTimeAsync(0);

describe('createAutosaver', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('waits for a pause, then saves only the newest value', async () => {
    const { calls, states, saver, saved } = setup();
    saver.change('a');
    await vi.advanceTimersByTimeAsync(400);
    saver.change('ab');
    await vi.advanceTimersByTimeAsync(499);
    expect(saved()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(saved()).toEqual(['ab']);
    calls[0].finish();
    await settle();
    expect(states).toEqual(['pending', 'pending', 'saving', 'saved']);
  });

  it('never overlaps saves, and saves what was typed during one', async () => {
    const { calls, states, saver, saved } = setup();
    saver.change('a');
    await vi.advanceTimersByTimeAsync(500);
    saver.change('ab');
    await vi.advanceTimersByTimeAsync(5000);
    saver.change('abc');
    await vi.advanceTimersByTimeAsync(5000);
    expect(saved()).toEqual(['a']);

    calls[0].finish();
    await settle();
    expect(saved()).toEqual(['a', 'abc']);
    expect(states.at(-1)).toBe('saving');

    calls[1].finish();
    await settle();
    expect(states.at(-1)).toBe('saved');
  });

  it('flush waits for the running save and everything after it', async () => {
    const { calls, saver, saved } = setup();
    saver.change('a');
    const first = saver.flush();
    saver.change('ab');
    const second = saver.flush();
    calls[0].finish();
    await settle();
    calls[1].finish();
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(saved()).toEqual(['a', 'ab']);
    expect(await saver.flush()).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it('keeps a failed value and tries it again', async () => {
    const { calls, states, saver, saved } = setup();
    saver.change('a');
    const failed = saver.flush();
    calls[0].fail();
    expect(await failed).toBe(false);
    expect(states.at(-1)).toBe('failed');

    const retried = saver.flush();
    calls[1].finish();
    expect(await retried).toBe(true);
    expect(saved()).toEqual(['a', 'a']);
  });

  it('prefers a newer value over the one that failed', async () => {
    const { calls, saver, saved } = setup();
    saver.change('a');
    void saver.flush();
    saver.change('ab');
    calls[0].fail();
    await settle();
    await vi.advanceTimersByTimeAsync(500);
    expect(saved()).toEqual(['a', 'ab']);
    calls[1].finish();
  });
});
