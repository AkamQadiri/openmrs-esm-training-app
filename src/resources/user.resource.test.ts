import { describe, expect, it, vi } from 'vitest';
import { openmrsFetch } from '@openmrs/esm-framework';
import { createStudent, findTakenUsernames } from './user.resource';

describe('createStudent', () => {
  it('flags the student to change the password at the next login', () => {
    vi.mocked(openmrsFetch).mockResolvedValue({} as Awaited<ReturnType<typeof openmrsFetch>>);

    createStudent({ username: 'nadia', givenName: 'Nadia', familyName: '', gender: 'f' } as never, 'Shared123', 'loc1');

    expect(vi.mocked(openmrsFetch).mock.calls[0][1].body).toMatchObject({
      userProperties: { forcePassword: 'true', defaultLocation: 'loc1' },
    });
  });
});

describe('findTakenUsernames', () => {
  it('looks up each username once, as first written, and returns those a user has in lowercase', async () => {
    vi.mocked(openmrsFetch).mockImplementation(
      async (url: string) =>
        ({ data: { results: url.includes('username=Admin') ? [{ uuid: 'u1' }] : [] } }) as Awaited<
          ReturnType<typeof openmrsFetch>
        >,
    );

    const taken = await findTakenUsernames(['Admin', 'admin', 'nadia']);

    expect(taken).toEqual(new Set(['admin']));
    expect(
      vi.mocked(openmrsFetch).mock.calls.map(([url]) => new URL(url, 'http://x').searchParams.get('username')),
    ).toEqual(['Admin', 'nadia']);
  });
});
