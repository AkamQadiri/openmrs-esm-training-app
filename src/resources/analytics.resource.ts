import { useCallback } from 'react';
import { useSWRConfig } from 'swr';
import { restBaseUrl, useOpenmrsPagination, useOpenmrsSWR } from '@openmrs/esm-framework';
import {
  type AssignedEnrollment,
  type CourseAnalytics,
  type CourseStudent,
  type EnrollmentStatus,
  type UserAnalytics,
} from '../types';
import { fetchAllEnrollments } from './enrollment.resource';

export function useCourseAnalytics(courseUuid: string) {
  const url = courseUuid ? `${restBaseUrl}/training/analytics/course/${courseUuid}` : null;

  const { data, ...rest } = useOpenmrsSWR<CourseAnalytics>(url);

  return { courseAnalytics: data?.data, ...rest };
}

const courseStudentRepresentation =
  'custom:(uuid,user:(uuid,display,person:(display)),progressPercentage,dateEnrolled,dateLastAccessed,dateCompleted,' +
  'assigned,dateDue,overdue,score,passed,completedLate,dateExpires,revoked)';

/**
 * Returns a function that reloads the analytics and the lists of enrollments, which every tab of the analytics page
 * shows some of. It goes through the framework's SWR cache rather than SWR's default one, and the paged keys are full
 * URLs.
 */
export function useRevalidateAnalytics() {
  const { mutate } = useSWRConfig();
  return useCallback(
    () =>
      mutate(
        (key) =>
          typeof key === 'string' &&
          (key.includes(`${restBaseUrl}/training/analytics/`) || key.includes(`${restBaseUrl}/training/enrollment?`)),
      ),
    [mutate],
  );
}

/**
 * Fetches a page of the enrollments in the course, with the student's name. The query keeps the students who have each
 * of its words in their username or name.
 */
export function useCourseStudents(courseUuid: string, query: string, pageSize: number) {
  const params = new URLSearchParams({ course: courseUuid, v: courseStudentRepresentation });
  if (query.trim()) {
    params.append('q', query.trim());
  }
  const url = courseUuid ? `${restBaseUrl}/training/enrollment?${params}` : null;

  const { data, ...rest } = useOpenmrsPagination<CourseStudent>(url, pageSize, {
    swrConfig: { keepPreviousData: true },
  });

  return { students: data ?? [], ...rest };
}

/** Fetches every enrollment in the course for an export. */
export function fetchAllCourseStudents(courseUuid: string): Promise<Array<CourseStudent>> {
  return fetchAllEnrollments<CourseStudent>(
    new URLSearchParams({ course: courseUuid, v: courseStudentRepresentation }),
  );
}

/** Who assigned enrollments are filtered by in the report of assigned training. Each one left out matches all. */
export interface AssignedEnrollmentFilter {
  courseUuid?: string;
  /** Keeps the students who have the role. */
  roleUuid?: string;
  /** Keeps the students whose default location is the location or one below it. */
  locationUuid?: string;
  /** Keeps the courses completed after their due date. */
  completedLate?: boolean;
  status?: EnrollmentStatus;
  /** Keeps the students who have each of its words in their username or name. */
  query?: string;
  /** Keeps the courses completed on or after the day, such as "2026-12-01". */
  completedFrom?: string;
  /** Keeps the courses completed on or before the day. */
  completedTo?: string;
}

const assignedEnrollmentRepresentation =
  'custom:(uuid,user:(uuid,display,person:(display)),course:(uuid,display,revision),progressPercentage,' +
  'dateEnrolled,dateLastAccessed,lastAccessedModule:(uuid),dateCompleted,assigned,dateAssigned,' +
  'assignedBy:(uuid,display,person:(display)),dateDue,overdue,score,passed,completedLate,dateExpires,revoked)';

function assignedEnrollmentParams(filter: AssignedEnrollmentFilter) {
  const params = new URLSearchParams();
  Object.entries({
    course: filter.courseUuid,
    role: filter.roleUuid,
    location: filter.locationUuid,
    status: filter.status,
    completedLate: filter.completedLate && 'true',
    q: filter.query?.trim(),
    completedFrom: filter.completedFrom,
    completedTo: filter.completedTo,
  }).forEach(([name, value]) => {
    if (value) {
      params.append(name, value);
    }
  });
  return params;
}

function assignedEnrollmentSearch(filter: AssignedEnrollmentFilter) {
  const params = assignedEnrollmentParams(filter);
  params.set('assigned', 'true');
  params.set('v', assignedEnrollmentRepresentation);
  return params;
}

/** Fetches a page of the assigned enrollments, those due first and the one due soonest first. */
export function useAssignedEnrollments(filter: AssignedEnrollmentFilter, pageSize: number) {
  const { data, ...rest } = useOpenmrsPagination<AssignedEnrollment>(
    `${restBaseUrl}/training/enrollment?${assignedEnrollmentSearch(filter)}`,
    pageSize,
    { swrConfig: { keepPreviousData: true } },
  );
  return { enrollments: data ?? [], ...rest };
}

/** Fetches every assigned enrollment that the filter keeps, for an export. */
export function fetchAllAssignedEnrollments(filter: AssignedEnrollmentFilter): Promise<Array<AssignedEnrollment>> {
  return fetchAllEnrollments<AssignedEnrollment>(assignedEnrollmentSearch(filter));
}

/**
 * Counts the assigned enrollments that the filter keeps in each status, whatever status it names, and those completed
 * late.
 */
export function useAssignedEnrollmentCounts(filter: AssignedEnrollmentFilter) {
  const params = assignedEnrollmentParams({ ...filter, status: undefined, completedLate: undefined });
  const { data, ...rest } = useOpenmrsSWR<Record<EnrollmentStatus | 'completedLate', number>>(
    `${restBaseUrl}/training/analytics/assigned?${params}`,
    { swrConfig: { keepPreviousData: true } },
  );
  return { counts: data?.data, ...rest };
}

/**
 * Finds the students who have each word of the query in their username or name. It searches enrollments, so the first
 * 50 of them may hold fewer students when some are in several courses.
 */
export function useStudentSearch(query: string) {
  const params = new URLSearchParams({
    q: query.trim(),
    v: 'custom:(uuid,user:(uuid,display,person:(display)))',
    limit: '50',
  });
  const url = query.trim() ? `${restBaseUrl}/training/enrollment?${params}` : null;

  const { data, ...rest } = useOpenmrsSWR<{ results: Array<Pick<CourseStudent, 'uuid' | 'user'>> }>(url);

  const students = data
    ? [...new Map(data.data.results.map((enrollment) => [enrollment.user.uuid, enrollment.user])).values()]
    : [];
  return { students, ...rest };
}

export function useUserAnalytics(userUuid: string) {
  const url = userUuid ? `${restBaseUrl}/training/analytics/user/${userUuid}` : null;

  const { data, ...rest } = useOpenmrsSWR<UserAnalytics>(url);

  return { userAnalytics: data?.data, ...rest };
}
