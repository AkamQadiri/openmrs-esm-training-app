import { useCallback } from 'react';
import { useSWRConfig } from 'swr';
import { openmrsFetch, restBaseUrl, useOpenmrsPagination, useOpenmrsSWR } from '@openmrs/esm-framework';
import { type CourseAnalytics, type CourseStudent, type UserAnalytics } from '../types';

export function useCourseAnalytics(courseUuid: string) {
  const url = courseUuid ? `${restBaseUrl}/training/analytics/course/${courseUuid}` : null;

  const { data, ...rest } = useOpenmrsSWR<CourseAnalytics>(url);

  return { courseAnalytics: data?.data, ...rest };
}

const courseStudentRepresentation =
  'custom:(uuid,user:(uuid,display,person:(display)),progressPercentage,dateEnrolled,dateLastAccessed,dateCompleted,' +
  'assigned,dateDue,score)';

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

/**
 * Fetches every enrollment in the course, page by page, for an export. It goes on while the server links a next page,
 * which it does whatever page size it allows.
 */
export async function fetchAllCourseStudents(courseUuid: string): Promise<Array<CourseStudent>> {
  const students: Array<CourseStudent> = [];
  let hasNext = true;
  while (hasNext) {
    const params = new URLSearchParams({
      course: courseUuid,
      v: courseStudentRepresentation,
      limit: '100',
      startIndex: String(students.length),
    });
    const { data } = await openmrsFetch<{ results: Array<CourseStudent>; links?: Array<{ rel: string }> }>(
      `${restBaseUrl}/training/enrollment?${params}`,
    );
    students.push(...data.results);
    hasNext = data.results.length > 0 && Boolean(data.links?.some((link) => link.rel === 'next'));
  }
  return students;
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
