import { type ExerciseType } from '../../types';
import { type EditableExercise } from '../authoring.resource';

/** The props of the form for one exercise type, which edits the content and the correct answer together. */
export interface ExerciseTypeFormProps<C, V = undefined> {
  id: string;
  content: C;
  validation: V;
  onChange: (content: C, validation: V) => void;
}

/** The content and correct answer of a new exercise of the type, in the shapes the exercise schemas require. */
export function createExerciseContent(
  exerciseType: ExerciseType,
): Pick<EditableExercise, 'exerciseType' | 'content' | 'validation'> {
  switch (exerciseType) {
    case 'MULTIPLE_CHOICE':
      return {
        exerciseType,
        content: {
          question: {},
          options: [
            { id: 'a', text: {} },
            { id: 'b', text: {} },
          ],
        },
        validation: { correctAnswer: 'a' },
      };
    case 'TRUE_FALSE':
      return { exerciseType, content: { statement: {} }, validation: { correctAnswer: true } };
    case 'FILL_IN_BLANK':
      return { exerciseType, content: { text: {}, options: [{}] }, validation: { correctAnswers: {} } };
    case 'MATCHING':
      return {
        exerciseType,
        content: { instructions: {}, leftItems: [{ id: '1', text: {} }], rightItems: [{ id: 'a', text: {} }] },
        validation: { correctMatches: { '1': 'a' } },
      };
    case 'ORDERING':
      return {
        exerciseType,
        content: {
          instructions: {},
          items: [
            { id: '1', text: {} },
            { id: '2', text: {} },
          ],
        },
        validation: { correctOrder: ['1', '2'] },
      };
    case 'CONCEPT_CREATION':
      return { exerciseType, content: { instructions: {}, requirements: { name: { primary: {} } } } };
    case 'FORM_CREATION':
      return {
        exerciseType,
        content: {
          instructions: {},
          requirements: { name: {}, description: {}, version: '1.0', encounterType: '', pages: [] },
        },
      };
  }
}

/** The smallest number, as text, that none of the ids is. Left matching items and ordering items have these ids. */
export function nextNumberId(ids: string[]) {
  let id = 1;
  while (ids.includes(String(id))) {
    id++;
  }
  return String(id);
}

/**
 * The first letter that none of the ids is. Multiple choice options and right matching items have these ids, so there
 * can be 26 of them at most.
 */
export function nextLetterId(ids: string[]) {
  return 'abcdefghijklmnopqrstuvwxyz'.split('').find((letter) => !ids.includes(letter));
}
