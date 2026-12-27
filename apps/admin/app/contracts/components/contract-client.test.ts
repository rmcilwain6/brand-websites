import { ContractDetailsSchema, defaultClausesFor } from '@repo/core/documents/contract';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { clausesForJobType, createContractSaver } from './contract-client';

const details = (clientName: string) => ContractDetailsSchema.parse({ clientName });
const ok = (data: unknown) => Response.json({ ok: true, data });
const refused = () =>
  Response.json({ ok: false, error: { code: 'CONFLICT', message: 'Changed' } }, { status: 409 });

const mockFetch = (...replies: (Response | Error)[]) => {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => {
    const reply = replies.shift();
    if (!reply) throw new Error('Unexpected request');
    if (reply instanceof Error) throw reply;
    return reply;
  });
  vi.stubGlobal('fetch', fetchMock);
  const sent = (call: number) => JSON.parse(String(fetchMock.mock.calls[call][1]?.body));
  return { fetchMock, sent };
};

afterEach(() => void vi.unstubAllGlobals());

describe('createContractSaver', () => {
  it('bases each save on the version the last one returned', async () => {
    const { sent } = mockFetch(ok({ updatedAt: 'v2' }), ok({ updatedAt: 'v3' }));
    const saver = createContractSaver('c_1', 'v1');
    await saver.save(details('A'));
    await saver.save(details('B'));
    expect([sent(0).updatedAt, sent(1).updatedAt, saver.version()]).toEqual(['v1', 'v2', 'v3']);
  });

  it('reports a change made somewhere else instead of overwriting it', async () => {
    const { fetchMock } = mockFetch(refused());
    await expect(createContractSaver('c_1', 'v1').save(details('A'))).rejects.toThrow('Changed');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('recovers when its own save went through but the reply was lost', async () => {
    const { sent } = mockFetch(
      new TypeError('network'),
      refused(),
      ok({ status: 'DRAFT', updatedAt: 'v2', details: { clientName: 'A' } }),
      ok({ updatedAt: 'v3' })
    );
    const saver = createContractSaver('c_1', 'v1');
    await expect(saver.save(details('A'))).rejects.toThrow(/reach the server/);
    await saver.save(details('AB'));
    expect(sent(3)).toMatchObject({ updatedAt: 'v2', details: { clientName: 'AB' } });
  });

  it('still refuses if someone else saved after a lost reply', async () => {
    mockFetch(
      new TypeError('network'),
      refused(),
      ok({ status: 'DRAFT', updatedAt: 'v2', details: { clientName: 'Other' } })
    );
    const saver = createContractSaver('c_1', 'v1');
    await expect(saver.save(details('A'))).rejects.toThrow();
    await expect(saver.save(details('AB'))).rejects.toThrow('Changed');
  });
});

describe('clausesForJobType', () => {
  it('applies the type’s defaults but keeps gifted, minors and Passion Projects', () => {
    const current = {
      ...defaultClausesFor('EVRYDAY'),
      gifted: true,
      minorsEvent: true,
      passionProjects: true
    };
    expect(clausesForJobType(current, 'IN_PRACTICE')).toEqual({ ...current, businessUse: true });
    expect(
      clausesForJobType({ ...current, businessUse: true, deposit: false }, 'TOGETHER')
    ).toEqual({ ...current, businessUse: false, deposit: true });
  });
});
