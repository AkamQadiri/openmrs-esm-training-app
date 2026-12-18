import { openmrsFetch, restBaseUrl, useOpenmrsSWR } from '@openmrs/esm-framework';
import {
  type ContentBlock,
  type Exercise,
  type ExerciseFeedback,
  type ExerciseType,
  type LocalizedText,
  type ModuleType,
} from '../types';

/** A course with the texts in every language, as the course editor reads and saves it. */
export interface EditableCourse {
  uuid?: string;
  names: LocalizedText;
  descriptions?: LocalizedText;
  /** Null clears it, since the server keeps a field that an update leaves out. */
  estimatedMinutes?: number | null;
  published?: boolean;
  version?: number;
  modules?: EditableModule[];
}

export interface EditableModule {
  uuid: string;
  moduleType: ModuleType;
  sortWeight: number;
  required: boolean;
  lesson?: { uuid: string; name: string };
  exercise?: { uuid: string; name: string; exerciseType: ExerciseType };
}

export interface EditableLesson {
  uuid?: string;
  names: LocalizedText;
  descriptions?: LocalizedText;
  content: ContentBlock[];
  /** Null clears it, since the server keeps a field that an update leaves out. */
  estimatedMinutes?: number | null;
}

export interface EditableExercise {
  uuid?: string;
  names: LocalizedText;
  exerciseType: ExerciseType;
  content: Exercise['content'];
  validation?: object;
  feedback?: ExerciseFeedback;
  allowRetry?: boolean;
}

const courseRepresentation =
  'custom:(uuid,names,descriptions,estimatedMinutes,published,version,' +
  'modules:(uuid,moduleType,sortWeight,required,lesson:(uuid,name),exercise:(uuid,name,exerciseType)))';

export function useEditableCourse(courseUuid: string | undefined) {
  const url = courseUuid ? `${restBaseUrl}/training/course/${courseUuid}?v=${courseRepresentation}` : null;
  const { data, ...rest } = useOpenmrsSWR<EditableCourse>(url);
  return { course: data?.data, ...rest };
}

export function useEditableLesson(lessonUuid: string | undefined) {
  const url = lessonUuid
    ? `${restBaseUrl}/training/lesson/${lessonUuid}?v=custom:(uuid,names,descriptions,content,estimatedMinutes)`
    : null;
  const { data, ...rest } = useOpenmrsSWR<EditableLesson>(url);
  return { lesson: data?.data, ...rest };
}

export function useEditableExercise(exerciseUuid: string | undefined) {
  const url = exerciseUuid
    ? `${restBaseUrl}/training/exercise/${exerciseUuid}?v=custom:(uuid,names,exerciseType,content,validation,feedback,allowRetry)`
    : null;
  const { data, ...rest } = useOpenmrsSWR<EditableExercise>(url);
  return { exercise: data?.data, ...rest };
}

/** Creates the item when it has no uuid, and otherwise updates it. */
function save<T extends { uuid?: string }>(resource: string, { uuid, ...item }: T) {
  return openmrsFetch<T>(`${restBaseUrl}/training/${resource}${uuid ? `/${uuid}` : ''}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: item,
  });
}

export function saveCourse({ modules, version, ...course }: EditableCourse) {
  return save('course', course);
}

export function saveLesson(lesson: EditableLesson) {
  return save('lesson', lesson);
}

export function saveExercise(exercise: EditableExercise) {
  return save('exercise', exercise);
}

export function addModule(
  courseUuid: string,
  module: Omit<EditableModule, 'uuid' | 'lesson' | 'exercise'> & {
    lesson?: string;
    exercise?: string;
  },
) {
  return save(`course/${courseUuid}/module`, { uuid: undefined, ...module });
}

export function updateModule(
  courseUuid: string,
  moduleUuid: string,
  changes: Partial<Pick<EditableModule, 'sortWeight' | 'required'>>,
) {
  return save(`course/${courseUuid}/module`, { uuid: moduleUuid, ...changes });
}

/** Takes the module out of the course. Its lesson or exercise stays, since other courses can use it too. */
export function removeModule(courseUuid: string, moduleUuid: string) {
  return openmrsFetch(`${restBaseUrl}/training/course/${courseUuid}/module/${moduleUuid}`, { method: 'DELETE' });
}

/** Uploads a file that lessons can show, and returns its uuid. */
export async function uploadMedia(file: File) {
  const body = new FormData();
  body.append('file', file);
  const response = await openmrsFetch<{ uuid: string }>(`${restBaseUrl}/training/media`, { method: 'POST', body });
  return response.data.uuid;
}
