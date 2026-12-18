import { openmrsFetch, restBaseUrl } from '@openmrs/esm-framework';
import { STUDENT_ROLE_UUID } from '../constants/roles';
import { type StudentRecord, type User } from '../types';

/** Creates a user with the student role and a person for the student's name and gender. */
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
      ...(defaultLocationUuid && { userProperties: { defaultLocation: defaultLocationUuid } }),
    },
  });
}
