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
    case 'ORDERING': {
      const first = randomNumberId([]);
      const second = randomNumberId([first]);
      return {
        exerciseType,
        content: {
          instructions: {},
          items: [
            { id: first, text: {} },
            { id: second, text: {} },
          ],
        },
        validation: { correctOrder: [first, second] },
      };
    }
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

/**
 * A number from 1 to 9999 that none of the ids is. The ids of an ordering exercise's items are random, so that they
 * don't give away the order that the student is asked for.
 */
export function randomNumberId(ids: string[]) {
  let id: string;
  do {
    id = String(1 + Math.floor(Math.random() * 9999));
  } while (ids.includes(id));
  return id;
}

/** The smallest number, as text, that none of the ids is. Left matching items have these ids. */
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
