import { openmrsFetch, restBaseUrl, useOpenmrsFetchAll, useSession } from '@openmrs/esm-framework';
import { type CourseEnrollment, type ModuleProgress } from '../types';

const enrollmentUrl = `${restBaseUrl}/training/enrollment`;
/** The fields of an enrollment the app reads; searches would otherwise return only uuid and display. */
const enrollmentRepresentation =
  'custom:(uuid,display,course:(uuid),completedAt,progressPercentage,lastAccessedModule:(uuid))';

/** Fetches every enrollment of the signed-in user. */
export function useEnrollments() {
  const userUuid = useSession()?.user?.uuid;
  const url = userUuid ? `${enrollmentUrl}?user=${userUuid}&v=${enrollmentRepresentation}` : null;

  const { data, ...rest } = useOpenmrsFetchAll<CourseEnrollment>(url);

  return { enrollments: data ?? [], ...rest };
}

/**
 * Fetches the signed-in user's enrollment in the course, or null when they have none, and the uuids of the course
 * modules they started and completed.
 */
export function useEnrollment(courseUuid: string) {
  const userUuid = useSession()?.user?.uuid;
  const url =
    userUuid && courseUuid
      ? `${enrollmentUrl}?user=${userUuid}&course=${courseUuid}&v=${enrollmentRepresentation}`
      : null;
  const { data, isLoading, error, mutate } = useOpenmrsFetchAll<CourseEnrollment>(url);
  const enrollment = data?.[0] ?? null;

  const {
    data: progress,
    isLoading: isLoadingProgress,
    error: progressError,
    mutate: mutateProgress,
  } = useOpenmrsFetchAll<ModuleProgress>(enrollment ? `${enrollmentUrl}/${enrollment.uuid}/progress` : null);
  const completedModuleUuids = new Set(
    (progress ?? []).filter((entry) => entry.completed).map((entry) => entry.courseModule.uuid),
  );

  const startedModuleUuids = new Set((progress ?? []).map((entry) => entry.courseModule.uuid));

  return {
    enrollment,
    completedModuleUuids,
    startedModuleUuids,
    isLoading: isLoading || isLoadingProgress,
    error: error ?? progressError,
    mutate: () => Promise.all([mutate(), mutateProgress()]),
  };
}

/** Enrolls the signed-in user, or returns the enrollment they already have. */
export function enrollInCourse(courseUuid: string) {
  return openmrsFetch<CourseEnrollment>(enrollmentUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { course: courseUuid },
  });
}

/** Records that the student opened the module, which also completes the lesson they move on from. */
export function startModule(enrollmentUuid: string, courseModuleUuid: string) {
  return postProgress(enrollmentUuid, { courseModule: courseModuleUuid });
}

export function completeModule(enrollmentUuid: string, courseModuleUuid: string) {
  return postProgress(enrollmentUuid, { courseModule: courseModuleUuid, completed: true });
}

function postProgress(enrollmentUuid: string, body: { courseModule: string; completed?: boolean }) {
  return openmrsFetch<ModuleProgress>(`${enrollmentUrl}/${enrollmentUuid}/progress`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}
