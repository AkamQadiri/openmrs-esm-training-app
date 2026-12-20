import { openmrsFetch, restBaseUrl, useOpenmrsFetchAll } from '@openmrs/esm-framework';
import { type ExerciseAttempt } from '../types';

const attemptRepresentation = 'custom:(uuid,exercise:(uuid),status,correct,feedback,allowRetry,response,correctAnswer)';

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
  return openmrsFetch<ExerciseAttempt>(`${attemptUrl(enrollmentUuid)}/${attemptUuid}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { response },
  });
}

/** Fetches the student's attempts at the exercise in this enrollment, latest first. */
export function useExerciseAttempts(enrollmentUuid: string, exerciseUuid: string) {
  const url = enrollmentUuid ? `${attemptUrl(enrollmentUuid)}?v=${attemptRepresentation}` : null;

  const { data, ...rest } = useOpenmrsFetchAll<ExerciseAttempt>(url);

  return { attempts: data?.filter((attempt) => attempt.exercise.uuid === exerciseUuid) ?? [], ...rest };
}
