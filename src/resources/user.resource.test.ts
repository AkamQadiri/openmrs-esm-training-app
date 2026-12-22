import { describe, expect, it, vi } from 'vitest';
import { openmrsFetch } from '@openmrs/esm-framework';
import { createStudent, findTakenUsernames } from './user.resource';

describe('createStudent', () => {
  it('posts the student to the training module, with the gender in uppercase', () => {
    vi.mocked(openmrsFetch).mockResolvedValue({} as Awaited<ReturnType<typeof openmrsFetch>>);

    createStudent({ username: 'nadia', givenName: 'Nadia', familyName: 'Haddad', gender: 'f' }, 'Shared123', 'loc1');

    const [url, init] = vi.mocked(openmrsFetch).mock.calls[0];
    expect(url).toBe('/ws/rest/v1/training/student');
    expect(init.body).toEqual({
      username: 'nadia',
      password: 'Shared123',
      givenName: 'Nadia',
      familyName: 'Haddad',
      gender: 'F',
      defaultLocation: 'loc1',
    });
  });

  it('leaves out an empty family name and default location', () => {
    vi.mocked(openmrsFetch).mockResolvedValue({} as Awaited<ReturnType<typeof openmrsFetch>>);

    createStudent({ username: 'nadia', givenName: 'Nadia', familyName: '', gender: 'F' }, 'Shared123', '');

    const { body } = vi.mocked(openmrsFetch).mock.calls[0][1];
    expect(body).not.toHaveProperty('familyName', expect.anything());
    expect(body).not.toHaveProperty('defaultLocation', expect.anything());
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
