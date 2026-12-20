import { describe, expect, it, vi } from 'vitest';
import { openmrsFetch } from '@openmrs/esm-framework';
import { createStudent } from './user.resource';

describe('createStudent', () => {
  it('flags the student to change the password at the next login', () => {
    vi.mocked(openmrsFetch).mockResolvedValue({} as Awaited<ReturnType<typeof openmrsFetch>>);

    createStudent({ username: 'nadia', givenName: 'Nadia', familyName: '', gender: 'f' } as never, 'Shared123', 'loc1');

    expect(vi.mocked(openmrsFetch).mock.calls[0][1].body).toMatchObject({
      userProperties: { forcePassword: 'true', defaultLocation: 'loc1' },
    });
  });
});
