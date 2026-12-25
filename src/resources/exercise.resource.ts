import { openmrsFetch, restBaseUrl, useOpenmrsSWR } from '@openmrs/esm-framework';
import { type Exercise, type ExerciseGrade } from '../types';

/** Fetches the exercise in the full representation, which includes its content. */
export function useExercise(exerciseUuid: string) {
  const url = exerciseUuid ? `${restBaseUrl}/training/exercise/${exerciseUuid}?v=full` : null;

  const { data, ...rest } = useOpenmrsSWR<Exercise>(url);

  return { exercise: data?.data, ...rest };
}

/** Grades an answer to the saved exercise for its author, without recording it. */
export function checkResponse(exerciseUuid: string, response: unknown) {
  return openmrsFetch<ExerciseGrade>(`${restBaseUrl}/training/exercise/${exerciseUuid}/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { response },
  });
}
