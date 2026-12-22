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
  published?: boolean;
  /** Null clears it, since the server keeps a field that an update leaves out. */
  passMark?: number | null;
  modules?: EditableModule[];
}

export interface EditableModule {
  uuid: string;
  /** The name of the module's lesson or exercise. */
  display: string;
  moduleType: ModuleType;
  sortWeight: number;
  required: boolean;
  lesson?: { uuid: string; estimatedMinutes?: number };
  exercise?: { uuid: string; exerciseType: ExerciseType; estimatedMinutes?: number };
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
  /** Null clears it, since the server keeps a field that an update leaves out. */
  estimatedMinutes?: number | null;
  /** Whether a student has had an answer graded, which a change to the correct answer does not regrade. Read-only. */
  answered?: boolean;
  /** Who last regraded the students' answers, and when. Read-only. */
  regradedBy?: { display: string; person?: { display: string } } | null;
  dateRegraded?: string | null;
}

const courseRepresentation =
  'custom:(uuid,names,descriptions,published,passMark,' +
  'modules:(uuid,display,moduleType,sortWeight,required,lesson:(uuid,estimatedMinutes),' +
  'exercise:(uuid,exerciseType,estimatedMinutes)))';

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
    ? `${restBaseUrl}/training/exercise/${exerciseUuid}?v=custom:(uuid,names,exerciseType,content,validation,feedback,allowRetry,estimatedMinutes,answered,regradedBy:(display,person:(display)),dateRegraded)`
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

export function saveCourse({ modules, ...course }: EditableCourse) {
  return save('course', course);
}

export function saveLesson(lesson: EditableLesson) {
  return save('lesson', lesson);
}

export function saveExercise({ answered, regradedBy, dateRegraded, ...exercise }: EditableExercise) {
  return save('exercise', exercise);
}

/**
 * Grades the students' counted answers to the exercise again against its saved answer key, and recalculates their
 * course scores.
 */
export function regradeExercise(exerciseUuid: string) {
  return openmrsFetch<{ regraded: number; changed: number }>(
    `${restBaseUrl}/training/exercise/${exerciseUuid}/regrade`,
    { method: 'POST' },
  );
}

/** A lesson or exercise that another course may use too. */
export interface ReusableItem {
  uuid: string;
  display: string;
  moduleType: ModuleType;
  exerciseType?: ExerciseType;
}

/**
 * Finds the lessons and exercises whose name in any language contains the query, the lessons first, at most 20 of
 * each.
 */
export function useReusableItemSearch(query: string) {
  const search = (resource: string, representation: string) =>
    query.trim()
      ? `${restBaseUrl}/training/${resource}?${new URLSearchParams({ q: query.trim(), v: representation, limit: '20' })}`
      : null;
  const lessons = useOpenmrsSWR<{ results: Array<Omit<ReusableItem, 'moduleType'>> }>(
    search('lesson', 'custom:(uuid,display)'),
  );
  const exercises = useOpenmrsSWR<{ results: Array<Omit<ReusableItem, 'moduleType'>> }>(
    search('exercise', 'custom:(uuid,display,exerciseType)'),
  );
  const items: Array<ReusableItem> = [
    ...(lessons.data?.data.results ?? []).map((item) => ({ ...item, moduleType: 'LESSON' as const })),
    ...(exercises.data?.data.results ?? []).map((item) => ({ ...item, moduleType: 'EXERCISE' as const })),
  ];
  return {
    items,
    isLoading: lessons.isLoading || exercises.isLoading,
    error: lessons.error ?? exercises.error,
  };
}

/** The sort weight that puts a new module after every module of the course. */
export function nextSortWeight(modules: EditableModule[]) {
  return Math.max(-1, ...modules.map((module) => module.sortWeight)) + 1;
}

export function addModule(
  courseUuid: string,
  module: Omit<EditableModule, 'uuid' | 'display' | 'lesson' | 'exercise'> & {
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
