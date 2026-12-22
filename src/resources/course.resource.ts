import {
  openmrsFetch,
  restBaseUrl,
  useOpenmrsFetchAll,
  useOpenmrsInfinite,
  useOpenmrsSWR,
} from '@openmrs/esm-framework';
import { type Course, type CourseFeedback, type CourseStructure } from '../types';

const courseStructureRepresentation =
  'custom:(name,description,estimatedMinutes,published,retired,passMark,' +
  'modules:(uuid,display,moduleType,required,' +
  'lesson:(uuid,description,estimatedMinutes),exercise:(uuid,exerciseType,estimatedMinutes)))';

/** Fetches the course with its modules in order, and each module's lesson or exercise. */
export function useCourseStructure(courseUuid: string) {
  const url = courseUuid ? `${restBaseUrl}/training/course/${courseUuid}?v=${courseStructureRepresentation}` : null;

  const { data, ...rest } = useOpenmrsSWR<CourseStructure>(url);

  return { courseStructure: data?.data, ...rest };
}

/** The fields of a course the app reads; searches would otherwise return only uuid and display. */
const courseRepresentation =
  'custom:(uuid,name,names,description,estimatedMinutes,published,retired,languages,' +
  'modules:(uuid,lesson:(estimatedMinutes),exercise:(estimatedMinutes)))';

/** The order courses are listed in: as they were created, newest first, or by name. */
export type CourseSort = 'oldest' | 'newest' | 'name';

/**
 * Fetches courses page by page, optionally filtered by name. The backend gives students only published courses;
 * publishedOnly also leaves out the drafts for other users, and includeRetired adds the retired courses.
 */
export function useCourses(
  query: string,
  { publishedOnly, includeRetired, sort }: { publishedOnly: boolean; includeRetired: boolean; sort: CourseSort },
) {
  const params = new URLSearchParams({ v: courseRepresentation });
  if (sort !== 'oldest') {
    params.append('sort', sort);
  }
  if (publishedOnly) {
    params.append('published', 'true');
  }
  if (includeRetired) {
    params.append('includeAll', 'true');
  }
  if (query.trim()) {
    params.append('q', query.trim());
  }

  const { data, ...rest } = useOpenmrsInfinite<Course>(`${restBaseUrl}/training/course?${params}`);

  return { courses: data ?? [], ...rest };
}

export function useAllCourses() {
  const { data, ...rest } = useOpenmrsFetchAll<Course>(`${restBaseUrl}/training/course?v=${courseRepresentation}`);

  return { courses: data ?? [], ...rest };
}

/** Fetches the feedback given on the enrollment's course, or null when there is none yet. */
export function useCourseFeedback(enrollmentUuid: string | undefined) {
  const url = enrollmentUuid ? `${restBaseUrl}/training/enrollment/${enrollmentUuid}/feedback` : null;
  const { data, ...rest } = useOpenmrsFetchAll<CourseFeedback>(url);

  return { feedback: data?.[0] ?? null, ...rest };
}

export function submitCourseFeedback(enrollmentUuid: string, feedback: CourseFeedback) {
  return openmrsFetch<CourseFeedback>(`${restBaseUrl}/training/enrollment/${enrollmentUuid}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: feedback,
  });
}

/** Takes the course out of the catalog, so that nobody can enroll in it. Its students keep their progress. */
export function retireCourse(courseUuid: string) {
  return openmrsFetch(`${restBaseUrl}/training/course/${courseUuid}`, { method: 'DELETE' });
}

export function restoreCourse(courseUuid: string) {
  return openmrsFetch(`${restBaseUrl}/training/course/${courseUuid}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // The server takes a POST for a restore only when deleted is the string "false" and the only property.
    body: { deleted: 'false' },
  });
}

/** Creates an unpublished copy of the course, with copies of its lessons and exercises. */
export function duplicateCourse(courseUuid: string) {
  return openmrsFetch<{ uuid: string }>(`${restBaseUrl}/training/course`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { copyOf: courseUuid },
  });
}

/** Removes the course from the database. The server refuses it once anybody has enrolled. */
export function purgeCourse(courseUuid: string) {
  return openmrsFetch(`${restBaseUrl}/training/course/${courseUuid}?purge=true`, { method: 'DELETE' });
}

/** The address that downloads the course as a course archive, a ZIP file another server can import. */
export function getCourseArchiveUrl(courseUuid: string) {
  return `${window.openmrsBase}${restBaseUrl}/training/coursearchive/${courseUuid}`;
}

/**
 * Creates a course from a course archive, or from a course.json on its own, as an unpublished draft. The server
 * answers 409 for a course it already has, which can be imported again as a copy under new uuids.
 */
export function importCourse(file: File, asCopy = false) {
  const body = new FormData();
  body.append('file', file);
  return openmrsFetch<{ uuid: string; name: string }>(
    `${restBaseUrl}/training/coursearchive${asCopy ? '?asCopy=true' : ''}`,
    {
      method: 'POST',
      body,
    },
  );
}
