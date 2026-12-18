import { restBaseUrl, useOpenmrsSWR } from '@openmrs/esm-framework';
import { type Exercise } from '../types';

/** Fetches the exercise in the full representation, which includes its content. */
export function useExercise(exerciseUuid: string) {
  const url = exerciseUuid ? `${restBaseUrl}/training/exercise/${exerciseUuid}?v=full` : null;

  const { data, ...rest } = useOpenmrsSWR<Exercise>(url);

  return { exercise: data?.data, ...rest };
}
