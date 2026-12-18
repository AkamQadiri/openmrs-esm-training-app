import { restBaseUrl, useOpenmrsSWR } from '@openmrs/esm-framework';
import { type Lesson } from '../types';

/** Fetches the lesson in the full representation, which includes its content blocks. */
export function useLesson(lessonUuid: string) {
  const url = lessonUuid ? `${restBaseUrl}/training/lesson/${lessonUuid}?v=full` : null;

  const { data, ...rest } = useOpenmrsSWR<Lesson>(url);

  return { lesson: data?.data, ...rest };
}
