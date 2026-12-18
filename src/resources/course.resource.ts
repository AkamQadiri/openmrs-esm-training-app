import {
  openmrsFetch,
  restBaseUrl,
  useOpenmrsFetchAll,
  useOpenmrsInfinite,
  useOpenmrsSWR,
} from '@openmrs/esm-framework';
import { type Course, type CourseFeedback, type CourseStructure } from '../types';

const courseStructureRepresentation =
  'custom:(name,description,estimatedMinutes,version,published,' +
  'modules:(uuid,display,moduleType,required,' +
  'lesson:(uuid,name,description,estimatedMinutes),exercise:(uuid,name,exerciseType)))';

/** Fetches the course with its modules in order, and each module's lesson or exercise. */
export function useCourseStructure(courseUuid: string) {
  const url = courseUuid ? `${restBaseUrl}/training/course/${courseUuid}?v=${courseStructureRepresentation}` : null;

  const { data, ...rest } = useOpenmrsSWR<CourseStructure>(url);

  return { courseStructure: data?.data, ...rest };
}

/** The fields of a course the app reads; searches would otherwise return only uuid and display. */
const courseRepresentation = 'custom:(uuid,display,name,description,estimatedMinutes,version,published)';

/**
 * Fetches courses page by page, optionally filtered by name. The backend gives students only published courses;
 * publishedOnly also leaves out the drafts for other users.
 */
export function useCourses(query: string, publishedOnly: boolean) {
  const params = new URLSearchParams({ v: courseRepresentation });
  if (publishedOnly) {
    params.append('published', 'true');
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

/** The address that downloads the course as a course archive, a ZIP file another server can import. */
export function getCourseArchiveUrl(courseUuid: string) {
  return `${window.openmrsBase}${restBaseUrl}/training/coursearchive/${courseUuid}`;
}

/** Creates a course from a course archive, or from a course.json on its own, as an unpublished draft. */
export function importCourse(file: File) {
  const body = new FormData();
  body.append('file', file);
  return openmrsFetch<{ uuid: string; name: string }>(`${restBaseUrl}/training/coursearchive`, {
    method: 'POST',
    body,
  });
}
