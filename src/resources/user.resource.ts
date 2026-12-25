import { openmrsFetch, restBaseUrl, useOpenmrsFetchAll, useOpenmrsSWR } from '@openmrs/esm-framework';
import { type NamedResource, type StudentRecord, type UserWithPerson } from '../types';

/**
 * Creates a student through the training module, which gives the user only the student role and flags it to change the
 * password at the next login, for the O3 versions that enforce it. Core's user resource would need the privileges to add
 * people and users, which also let the caller edit any person.
 */
export function createStudent(student: StudentRecord, password: string, defaultLocationUuid: string) {
  return openmrsFetch<{ uuid: string; username: string }>(`${restBaseUrl}/training/student`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: {
      username: student.username,
      password,
      givenName: student.givenName,
      familyName: student.familyName || undefined,
      gender: student.gender.toUpperCase(),
      defaultLocation: defaultLocationUuid || undefined,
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
  const { data, ...rest } = useOpenmrsFetchAll<NamedResource>(`${restBaseUrl}/training/role`);
  return { roles: data ?? [], ...rest };
}

/** Every location, by which a course can be assigned to the users who have it as their default. */
export function useAllLocations() {
  const { data, ...rest } = useOpenmrsFetchAll<NamedResource>(`${restBaseUrl}/location?v=custom:(uuid,display)`);
  return { locations: data ?? [], ...rest };
}
