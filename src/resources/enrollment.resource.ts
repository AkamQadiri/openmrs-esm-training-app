import { openmrsFetch, restBaseUrl, useOpenmrsFetchAll, useSession } from '@openmrs/esm-framework';
import { type CourseEnrollment, type ExerciseAttempt, type ModuleProgress } from '../types';

const enrollmentUrl = `${restBaseUrl}/training/enrollment`;
/** The fields of an enrollment the app reads; searches would otherwise return only uuid and display. */
const enrollmentRepresentation =
  'custom:(uuid,course:(uuid,display),dateCompleted,progressPercentage,lastAccessedModule:(uuid),' +
  'assigned,dateAssigned,dateDue,overdue,completedLate,test,score,passMark,passed,dateExpires,revoked,canRetake,' +
  'verificationCode)';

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

type GradedAttempt = Pick<ExerciseAttempt, 'exercise' | 'correct'> & { attemptNumber: number };

/**
 * Fetches whether the first graded answer to each exercise of the enrollment was right, by exercise uuid, which is what
 * the score counts.
 */
export function useFirstTryResults(enrollmentUuid: string | undefined) {
  const { data, isLoading, error, mutate } = useOpenmrsFetchAll<GradedAttempt>(
    enrollmentUuid
      ? `${enrollmentUrl}/${enrollmentUuid}/attempt?v=custom:(exercise:(uuid),attemptNumber,correct)`
      : null,
  );
  return { firstTryResults: getFirstTryResults(data ?? []), isLoading, error, mutate };
}

function getFirstTryResults(attempts: Array<GradedAttempt>): Map<string, boolean> {
  const results = new Map<string, boolean>();
  const graded = attempts.filter((attempt) => attempt.correct != null);
  for (const { exercise, correct } of graded.sort((a, b) => a.attemptNumber - b.attemptNumber)) {
    if (!results.has(exercise.uuid)) {
      results.set(exercise.uuid, correct);
    }
  }
  return results;
}

/** Fetches every enrollment of the user, outside React. */
export function fetchUserEnrollments(userUuid: string): Promise<Array<CourseEnrollment>> {
  return fetchAllEnrollments<CourseEnrollment>(new URLSearchParams({ user: userUuid, v: enrollmentRepresentation }));
}

/**
 * Fetches every enrollment that the search finds, page by page. It goes on while the server links a next page, which
 * it does whatever page size it allows.
 */
export async function fetchAllEnrollments<T>(search: URLSearchParams): Promise<Array<T>> {
  const enrollments: Array<T> = [];
  let hasNext = true;
  while (hasNext) {
    const params = new URLSearchParams(search);
    params.set('limit', '100');
    params.set('startIndex', String(enrollments.length));
    const { data } = await openmrsFetch<{ results: Array<T>; links?: Array<{ rel: string }> }>(
      `${enrollmentUrl}?${params}`,
    );
    enrollments.push(...data.results);
    hasNext = data.results.length > 0 && Boolean(data.links?.some((link) => link.rel === 'next'));
  }
  return enrollments;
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

/** Takes the assignment and its due date off the enrollment. */
export function unassignCourse(enrollmentUuid: string) {
  return updateEnrollment(enrollmentUuid, { assigned: false });
}

/** Moves the due date of an assigned course that is not completed, such as to "2026-12-31", or removes it. */
export function changeDueDate(enrollmentUuid: string, dateDue: string | null) {
  return updateEnrollment(enrollmentUuid, { dateDue });
}

/** Lets the student start the course over. The enrollment stays. */
export function resetEnrollment(enrollmentUuid: string) {
  return updateEnrollment(enrollmentUuid, { reset: true });
}

/**
 * Lets the student take the course again to renew the certificate, which stays valid until it expires. The enrollment
 * returned is in another course when the course has a later revision.
 */
export function retakeCourse(enrollmentUuid: string) {
  return updateEnrollment(enrollmentUuid, { retake: true });
}

function updateEnrollment(
  enrollmentUuid: string,
  body: { assigned: false } | { dateDue: string | null } | { reset: true } | { retake: true },
) {
  return openmrsFetch<CourseEnrollment>(`${enrollmentUrl}/${enrollmentUuid}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}

/** Lets the student do the module again. */
export function resetModule(enrollmentUuid: string, progressUuid: string) {
  return openmrsFetch(`${enrollmentUrl}/${enrollmentUuid}/progress/${progressUuid}`, { method: 'DELETE' });
}

/**
 * Fetches another user's progress in each module of a course, by course module uuid, and their graded attempts at each
 * exercise, oldest first, with what checking a practical task found wrong. Needs the analytics privilege.
 */
export function useStudentModuleRecords(enrollmentUuid: string) {
  const progressUrl = `${enrollmentUrl}/${enrollmentUuid}/progress?v=custom:(uuid,courseModule:(uuid),completed)`;
  const attemptUrl = `${enrollmentUrl}/${enrollmentUuid}/attempt?v=custom:(uuid,exercise:(uuid),attemptNumber,correct,evaluationErrors,questions)`;
  const progress = useOpenmrsFetchAll<ModuleProgress>(progressUrl);
  const attempts = useOpenmrsFetchAll<
    Pick<ExerciseAttempt, 'uuid' | 'exercise' | 'correct' | 'evaluationErrors' | 'questions'> & {
      attemptNumber: number;
    }
  >(attemptUrl);

  const graded = (attempts.data ?? [])
    .filter((attempt) => attempt.correct != null)
    .sort((a, b) => a.attemptNumber - b.attemptNumber);
  return {
    progressByModule: new Map((progress.data ?? []).map((entry) => [entry.courseModule.uuid, entry])),
    attemptsByExercise: (exerciseUuid: string) =>
      graded
        .filter((attempt) => attempt.exercise.uuid === exerciseUuid)
        .map(({ uuid, correct, evaluationErrors, questions }) => ({
          uuid,
          correct,
          problems: [evaluationErrors, ...(questions ?? []).map((question) => question.evaluationErrors)].flatMap(
            (errors) => errors ?? [],
          ),
        })),
    isLoading: progress.isLoading || attempts.isLoading,
    error: progress.error ?? attempts.error,
    mutate: () => Promise.all([progress.mutate(), attempts.mutate()]),
  };
}

/**
 * Assigns the course to the users, to everyone who has the role now, or to everyone whose default location is the
 * location or one below it now, due by the date if one is given.
 */
export function assignCourse(
  courseUuid: string,
  to: { users: Array<string> } | { role: string } | { location: string },
  dateDue: string | null,
) {
  return openmrsFetch<{ assigned: number; alreadyAssigned: number; alreadyCompleted: number }>(
    `${restBaseUrl}/training/assignment`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { course: courseUuid, ...to, ...(dateDue && { dateDue }) },
    },
  );
}

function postProgress(enrollmentUuid: string, body: { courseModule: string; completed?: boolean }) {
  return openmrsFetch<ModuleProgress>(`${enrollmentUrl}/${enrollmentUuid}/progress`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}
