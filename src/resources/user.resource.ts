import { openmrsFetch, restBaseUrl, useOpenmrsFetchAll, useOpenmrsSWR } from '@openmrs/esm-framework';
import { STUDENT_ROLE_UUID } from '../constants/roles';
import { type StudentRecord, type User, type UserWithPerson } from '../types';

/**
 * Creates a user with the student role and a person for the student's name and gender. The user is flagged to change
 * the password at the next login, for the O3 versions that enforce it.
 */
export function createStudent(student: StudentRecord, password: string, defaultLocationUuid: string) {
  return openmrsFetch<User>(`${restBaseUrl}/user`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: {
      username: student.username,
      password,
      person: {
        names: [{ givenName: student.givenName, familyName: student.familyName || undefined }],
        gender: student.gender.toUpperCase(),
      },
      roles: [STUDENT_ROLE_UUID],
      userProperties: { forcePassword: 'true', ...(defaultLocationUuid && { defaultLocation: defaultLocationUuid }) },
    },
  });
}

/** Finds up to 20 users by username or name. */
export function useUserSearch(query: string) {
  const params = new URLSearchParams({ q: query.trim(), v: 'custom:(uuid,display,person:(display))', limit: '20' });
  const url = query.trim() ? `${restBaseUrl}/user?${params}` : null;
  const { data, ...rest } = useOpenmrsSWR<{ results: Array<UserWithPerson> }>(url);
  return { users: data?.data.results ?? [], ...rest };
}

export function useRoles() {
  const { data, ...rest } = useOpenmrsFetchAll<{ uuid: string; display: string }>(
    `${restBaseUrl}/role?v=custom:(uuid,display)`,
  );
  return { roles: data ?? [], ...rest };
}
