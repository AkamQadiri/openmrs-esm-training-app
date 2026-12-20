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

/** How many usernames are looked up at a time, so that a large file does not flood the server. */
const usernameLookupsAtATime = 5;

/**
 * Returns, in lowercase, the usernames that an active user already has, as a username or a system id. Each is looked
 * up once, as first written, since the reference application's database compares them ignoring case.
 */
export async function findTakenUsernames(usernames: Array<string>): Promise<Set<string>> {
  const taken = new Set<string>();
  const firstWritten = new Map<string, string>();
  for (const username of usernames) {
    if (!firstWritten.has(username.toLowerCase())) {
      firstWritten.set(username.toLowerCase(), username);
    }
  }
  const queue = [...firstWritten.values()];
  const lookUpNext = async () => {
    for (let username = queue.shift(); username !== undefined; username = queue.shift()) {
      const params = new URLSearchParams({ username, v: 'custom:(uuid)' });
      const { data } = await openmrsFetch<{ results: Array<{ uuid: string }> }>(`${restBaseUrl}/user?${params}`);
      if (data.results.length > 0) {
        taken.add(username.toLowerCase());
      }
    }
  };
  await Promise.all(Array.from({ length: usernameLookupsAtATime }, lookUpNext));
  return taken;
}

/** Finds up to 20 users by username or name. */
export function useUserSearch(query: string) {
  const params = new URLSearchParams({ q: query.trim(), v: 'custom:(uuid,display,person:(display))', limit: '20' });
  const url = query.trim() ? `${restBaseUrl}/user?${params}` : null;
  const { data, ...rest } = useOpenmrsSWR<{ results: Array<UserWithPerson> }>(url);
  return { users: data?.data.results ?? [], ...rest };
}

/**
 * The roles a course can be assigned to, from the module, which lists them to course managers and analysts. Core's
 * role resource needs the privilege to manage roles.
 */
export function useRoles() {
  const { data, ...rest } = useOpenmrsFetchAll<{ uuid: string; display: string }>(`${restBaseUrl}/training/role`);
  return { roles: data ?? [], ...rest };
}
