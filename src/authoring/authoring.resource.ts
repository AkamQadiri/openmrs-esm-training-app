import { useState } from 'react';
import { openmrsFetch, restBaseUrl, useOpenmrsSWR } from '@openmrs/esm-framework';
import {
  type ContentBlock,
  type CourseCategory,
  type Exercise,
  type ExerciseFeedback,
  type ExerciseType,
  type LocalizedText,
  type ModuleType,
} from '../types';

/** A course with the texts in every language, as the course editor reads and saves it. */
export interface EditableCourse {
  uuid?: string;
  /** The version the item was read in. The server refuses a save made from an older one, and does not check without it. */
  version?: number;
  names: LocalizedText;
  descriptions?: LocalizedText;
  /** What students can do after the course, one objective a line. */
  objectives?: LocalizedText;
  /** Who the course is for. */
  audience?: LocalizedText;
  categories?: CourseCategory[];
  published?: boolean;
  /** Null clears it, since the server keeps a field that an update leaves out. */
  passMark?: number | null;
  /** How many months the certificate is valid. Null clears it, and the certificate then does not expire. */
  validMonths?: number | null;
  modules?: EditableModule[];
  /** Which revision of the course this is, from 1. Read-only. */
  revision?: number;
  /** Whether students are enrolled, which fixes the modules and the pass mark. Read-only. */
  hasStudents?: boolean;
}

/** A course category with its name in every language. */
export interface EditableCategory {
  uuid?: string;
  names: LocalizedText;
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
  /** The version the item was read in. The server refuses a save made from an older one, and does not check without it. */
  version?: number;
  names: LocalizedText;
  descriptions?: LocalizedText;
  content: ContentBlock[];
  /** Null clears it, since the server keeps a field that an update leaves out. */
  estimatedMinutes?: number | null;
}

export interface EditableExercise {
  uuid?: string;
  /** The version the item was read in. The server refuses a save made from an older one, and does not check without it. */
  version?: number;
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
  'custom:(uuid,version,names,descriptions,objectives,audience,categories:(uuid,display),published,passMark,' +
  'validMonths,revision,hasStudents,' +
  'modules:(uuid,display,moduleType,sortWeight,required,lesson:(uuid,estimatedMinutes),' +
  'exercise:(uuid,exerciseType,estimatedMinutes)))';

let openedEditors = 0;

/**
 * Loads what an editor starts from. Each opened editor has a cache key of its own, since a cached copy can be older than
 * what is saved by now, and the editor would then start from it.
 */
function useEditable<T>(url: string | null) {
  const [editor] = useState(() => ++openedEditors);
  return useOpenmrsSWR<T>(url && [url, editor], { url: ([url]) => url });
}

export function useEditableCourse(courseUuid: string | undefined) {
  const url = courseUuid ? `${restBaseUrl}/training/course/${courseUuid}?v=${courseRepresentation}` : null;
  const { data, ...rest } = useEditable<EditableCourse>(url);
  return { course: data?.data, ...rest };
}

export function useEditableLesson(lessonUuid: string | undefined) {
  const url = lessonUuid
    ? `${restBaseUrl}/training/lesson/${lessonUuid}?v=custom:(uuid,version,names,descriptions,content,estimatedMinutes)`
    : null;
  const { data, ...rest } = useEditable<EditableLesson>(url);
  return { lesson: data?.data, ...rest };
}

export function useEditableExercise(exerciseUuid: string | undefined) {
  const url = exerciseUuid
    ? `${restBaseUrl}/training/exercise/${exerciseUuid}?v=custom:(uuid,version,names,exerciseType,content,validation,feedback,allowRetry,estimatedMinutes,answered,regradedBy:(display,person:(display)),dateRegraded)`
    : null;
  const { data, ...rest } = useEditable<EditableExercise>(url);
  return { exercise: data?.data, ...rest };
}

/** Writes a value the same whatever the order of its keys, and nothing as an object that is empty. */
export function toComparable(value: unknown): string {
  return JSON.stringify(value ?? {}, (_, part) =>
    part && typeof part === 'object' && !Array.isArray(part)
      ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)))
      : part,
  );
}

/** The fields of the item that differ from the saved ones. */
function changedFields<T extends object>(item: T, saved: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(item).filter(([key, value]) => toComparable(value) !== toComparable(saved[key])),
  ) as Partial<T>;
}

/**
 * Creates the item when it has no uuid, and otherwise updates it. Given what the editor started from, an update sends
 * only the fields that the author changed, so that saving over someone else's changes keeps what they changed elsewhere.
 */
function save<T extends { uuid?: string; version?: number }>(
  resource: string,
  { uuid, version, ...item }: T,
  saved?: T,
  representation = 'default',
) {
  return openmrsFetch<T>(`${restBaseUrl}/training/${resource}${uuid ? `/${uuid}` : ''}?v=${representation}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { ...(saved ? changedFields(item, saved as typeof item) : item), version },
  });
}

export function saveCourse(course: EditableCourse, saved?: EditableCourse) {
  return save('course', toCourseBody(course), saved && toCourseBody(saved));
}

/** The fields of a course that saving sends, with its categories by their uuids. */
function toCourseBody({ modules, revision, hasStudents, categories, ...course }: EditableCourse) {
  return { ...course, categories: (categories ?? []).map((category) => category.uuid) };
}

/** Fetches the course categories with their names in every language, to edit them. */
export function useEditableCategories() {
  const { data, ...rest } = useEditable<{ results: Array<EditableCategory> }>(
    `${restBaseUrl}/training/category?v=custom:(uuid,names)&limit=100`,
  );
  return { categories: data?.data.results, ...rest };
}

export function saveCategory(category: EditableCategory) {
  return save('category', category);
}

/** Deletes the category, which courses then no longer have. */
export function deleteCategory(categoryUuid: string) {
  return openmrsFetch(`${restBaseUrl}/training/category/${categoryUuid}`, { method: 'DELETE' });
}

export function saveLesson(lesson: EditableLesson, saved?: EditableLesson) {
  return save('lesson', lesson, saved);
}

export function saveExercise(
  { answered, regradedBy, dateRegraded, ...exercise }: EditableExercise,
  saved?: EditableExercise,
) {
  const { content, validation } = changedFields(exercise, saved ?? exercise);
  // Sent together when either changed, since a question must not end up with the answer to someone else's version of it.
  const hasNewQuestionOrAnswer = Boolean(content || validation);
  return save<EditableExercise>(
    'exercise',
    exercise,
    saved && hasNewQuestionOrAnswer ? { ...saved, content: undefined, validation: undefined } : saved,
    // Says whether students have answered it by now.
    'custom:(uuid,version,answered)',
  );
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
