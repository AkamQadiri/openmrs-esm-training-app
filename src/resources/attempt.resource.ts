import { openmrsFetch, restBaseUrl, useOpenmrsFetchAll } from '@openmrs/esm-framework';
import { type ExerciseAttempt } from '../types';

const attemptRepresentation =
  'custom:(uuid,exercise:(uuid),status,correct,feedback,optionFeedback,evaluationErrors,questions,canRetry,response,' +
  'correctAnswer)';

function attemptUrl(enrollmentUuid: string) {
  return `${restBaseUrl}/training/enrollment/${enrollmentUuid}/attempt`;
}

/** Starts an attempt, or returns the one the student has open. */
export function startExerciseAttempt(enrollmentUuid: string, exerciseUuid: string) {
  return openmrsFetch<ExerciseAttempt>(attemptUrl(enrollmentUuid), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { exercise: exerciseUuid },
  });
}

export function submitExerciseAttempt(enrollmentUuid: string, attemptUuid: string, response: unknown) {
  return updateAttempt(enrollmentUuid, attemptUuid, { response });
}

/** Keeps what the student has entered so far in the open attempt, without grading it. */
export function saveDraftResponse(enrollmentUuid: string, attemptUuid: string, draft: unknown) {
  return updateAttempt(enrollmentUuid, attemptUuid, { draft });
}

function updateAttempt(enrollmentUuid: string, attemptUuid: string, body: { response: unknown } | { draft: unknown }) {
  return openmrsFetch<ExerciseAttempt>(`${attemptUrl(enrollmentUuid)}/${attemptUuid}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}

/** Fetches the student's attempts at the exercise in this enrollment, latest first. */
export function useExerciseAttempts(enrollmentUuid: string, exerciseUuid: string) {
  const url = enrollmentUuid ? `${attemptUrl(enrollmentUuid)}?v=${attemptRepresentation}` : null;

  const { data, mutate, ...rest } = useOpenmrsFetchAll<ExerciseAttempt>(url);

  /** Puts a saved draft in the loaded attempts, so that a student who comes back starts from it. */
  const updateResponse = (attemptUuid: string, response: unknown) =>
    mutate(
      (pages) =>
        pages?.map((page) => ({
          ...page,
          data: {
            ...page.data,
            results: page.data.results.map((attempt) =>
              // Not over the answer that was submitted while the draft was being saved.
              attempt.uuid === attemptUuid && attempt.status === 'IN_PROGRESS' ? { ...attempt, response } : attempt,
            ),
          },
        })),
      { revalidate: false },
    );

  return {
    attempts: data?.filter((attempt) => attempt.exercise.uuid === exerciseUuid) ?? [],
    mutate,
    updateResponse,
    ...rest,
  };
}
