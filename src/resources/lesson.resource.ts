import { openmrsFetch, restBaseUrl, useOpenmrsSWR } from '@openmrs/esm-framework';
import { type Lesson } from '../types';

const getLessonUrl = (lessonUuid: string) => `${restBaseUrl}/training/lesson/${lessonUuid}?v=full`;

/** Fetches the lesson in the full representation, which includes its content blocks. */
export function useLesson(lessonUuid: string) {
  const url = lessonUuid ? getLessonUrl(lessonUuid) : null;

  const { data, ...rest } = useOpenmrsSWR<Lesson>(url);

  return { lesson: data?.data, ...rest };
}

/** Fetches a lesson with its content once, rather than for a page that shows it. */
export function fetchLesson(lessonUuid: string) {
  return openmrsFetch<Lesson>(getLessonUrl(lessonUuid));
}
