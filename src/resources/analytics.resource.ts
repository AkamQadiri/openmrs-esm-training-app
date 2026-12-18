import { restBaseUrl, useOpenmrsFetchAll, useOpenmrsSWR } from '@openmrs/esm-framework';
import { type CourseAnalytics, type CourseStudent, type User, type UserAnalytics } from '../types';

export function useCourseAnalytics(courseUuid: string) {
  const url = courseUuid ? `${restBaseUrl}/training/analytics/course/${courseUuid}` : null;

  const { data, ...rest } = useOpenmrsSWR<CourseAnalytics>(url);

  return { courseAnalytics: data?.data, ...rest };
}

/** Fetches every enrollment in the course, with the student's name. */
export function useCourseStudents(courseUuid: string) {
  const url = courseUuid
    ? `${restBaseUrl}/training/enrollment?course=${courseUuid}&v=custom:(uuid,user:(uuid,display,person:(display)),progressPercentage,dateEnrolled,dateLastAccessed,dateCompleted)`
    : null;

  const { data, ...rest } = useOpenmrsFetchAll<CourseStudent>(url);

  return { students: data ?? [], ...rest };
}

export function useUserAnalytics(userUuid: string) {
  const url = userUuid ? `${restBaseUrl}/training/analytics/user/${userUuid}` : null;

  const { data, ...rest } = useOpenmrsSWR<UserAnalytics>(url);

  return { userAnalytics: data?.data, ...rest };
}

/**
 * Finds the user with this username, or else one whose username differs only in case, as sign-in on MySQL allows. The
 * user search also matches names and username prefixes, unordered, so every page of matches is read.
 */
export function useUserByUsername(username: string) {
  const query = username.trim();
  const url = query ? `${restBaseUrl}/user?q=${encodeURIComponent(query)}&v=custom:(uuid,display,username)` : null;

  const { data, ...rest } = useOpenmrsFetchAll<User & { username: string }>(url);

  const user =
    data?.find((candidate) => candidate.username === query) ??
    data?.find((candidate) => candidate.username?.toLowerCase() === query.toLowerCase());

  return { user, ...rest };
}
