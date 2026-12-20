import { useCallback } from 'react';
import { useSWRConfig } from 'swr';
import { openmrsFetch, restBaseUrl, useOpenmrsPagination, useOpenmrsSWR } from '@openmrs/esm-framework';
import {
  type AssignedEnrollment,
  type CourseAnalytics,
  type CourseStudent,
  type EnrollmentStatus,
  type UserAnalytics,
} from '../types';

export function useCourseAnalytics(courseUuid: string) {
  const url = courseUuid ? `${restBaseUrl}/training/analytics/course/${courseUuid}` : null;

  const { data, ...rest } = useOpenmrsSWR<CourseAnalytics>(url);

  return { courseAnalytics: data?.data, ...rest };
}

const courseStudentRepresentation =
  'custom:(uuid,user:(uuid,display,person:(display)),progressPercentage,dateEnrolled,dateLastAccessed,dateCompleted,' +
  'assigned,dateDue,score,passed)';

/**
 * Returns a function that reloads a course's analytics and students, which other tabs of the analytics page may be
 * showing. It goes through the framework's SWR cache rather than SWR's default one, and the students' paged keys are full URLs.
 */
export function useRevalidateCourseAnalytics() {
  const { mutate } = useSWRConfig();
  return useCallback(
    (courseUuid: string) =>
      mutate(
        (key) =>
          typeof key === 'string' &&
          (key.endsWith(`${restBaseUrl}/training/analytics/course/${courseUuid}`) ||
            (key.includes(`${restBaseUrl}/training/enrollment?`) && key.includes(`course=${courseUuid}`))),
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
  status?: EnrollmentStatus;
  /** Keeps the students who have each of its words in their username or name. */
  query?: string;
}

const assignedEnrollmentRepresentation =
  'custom:(uuid,user:(uuid,display,person:(display)),course:(uuid,display),progressPercentage,dateEnrolled,' +
  'dateLastAccessed,lastAccessedModule:(uuid),dateCompleted,assigned,dateDue,score,passed)';

function assignedEnrollmentParams({ courseUuid, roleUuid, status, query }: AssignedEnrollmentFilter) {
  const params = new URLSearchParams({ assigned: 'true', v: assignedEnrollmentRepresentation });
  Object.entries({ course: courseUuid, role: roleUuid, status, q: query?.trim() }).forEach(([name, value]) => {
    if (value) {
      params.append(name, value);
    }
  });
  return params;
}

/** Fetches a page of the open courses' assigned enrollments, those due first and the one due soonest first. */
export function useAssignedEnrollments(filter: AssignedEnrollmentFilter, pageSize: number) {
  const { data, ...rest } = useOpenmrsPagination<AssignedEnrollment>(
    `${restBaseUrl}/training/enrollment?${assignedEnrollmentParams(filter)}`,
    pageSize,
    { swrConfig: { keepPreviousData: true } },
  );
  return { enrollments: data ?? [], ...rest };
}

/** Fetches every assigned enrollment that the filter keeps, for an export. */
export function fetchAllAssignedEnrollments(filter: AssignedEnrollmentFilter): Promise<Array<AssignedEnrollment>> {
  return fetchAllEnrollments<AssignedEnrollment>(assignedEnrollmentParams(filter));
}

/**
 * Fetches every enrollment that the search finds, page by page. It goes on while the server links a next page, which
 * it does whatever page size it allows.
 */
async function fetchAllEnrollments<T>(search: URLSearchParams): Promise<Array<T>> {
  const enrollments: Array<T> = [];
  let hasNext = true;
  while (hasNext) {
    const params = new URLSearchParams(search);
    params.set('limit', '100');
    params.set('startIndex', String(enrollments.length));
    const { data } = await openmrsFetch<{ results: Array<T>; links?: Array<{ rel: string }> }>(
      `${restBaseUrl}/training/enrollment?${params}`,
    );
    enrollments.push(...data.results);
    hasNext = data.results.length > 0 && Boolean(data.links?.some((link) => link.rel === 'next'));
  }
  return enrollments;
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

/** Fetches how many students are enrolled in the course, without their enrollments. */
export function useCourseEnrollmentCount(courseUuid: string | null) {
  const url = courseUuid
    ? `${restBaseUrl}/training/enrollment?course=${courseUuid}&v=custom:(uuid)&limit=1&totalCount=true`
    : null;

  const { data, ...rest } = useOpenmrsSWR<{ totalCount: number }>(url);

  return { count: data?.data.totalCount, ...rest };
}

export function useUserAnalytics(userUuid: string) {
  const url = userUuid ? `${restBaseUrl}/training/analytics/user/${userUuid}` : null;

  const { data, ...rest } = useOpenmrsSWR<UserAnalytics>(url);

  return { userAnalytics: data?.data, ...rest };
}
