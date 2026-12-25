import { useTranslation } from 'react-i18next';
import {
  type BaseExerciseContent,
  type ClinicTaskContent,
  type ConceptCreationContent,
  type ExerciseFeedback,
  type ExerciseType,
  type FillInBlankContent,
  type FormCreationContent,
  type LocalizedText,
  type MatchingContent,
  type MultipleChoiceContent,
  type OrderingContent,
  type Question,
  type QuestionFeedback,
  type QuestionSetContent,
  type QuestionType,
  type TrueFalseContent,
} from '../../types';
import { hasEnglish } from '../../utils/helpers';
import { type EditableExercise } from '../authoring.resource';

/** The props of the form for one exercise type, which edits the content and the correct answer together. */
export interface ExerciseTypeFormProps<C, V = undefined> {
  id: string;
  content: C;
  validation: V;
  /** Receives the messages too when they change with the content, as those about the options do. */
  onChange: (content: C, validation: V, feedback?: QuestionFeedback) => void;
  /** Marks the texts that need English and have none, after a save was refused. */
  showErrors?: boolean;
}

/** An exercise with one question, or a question of an exercise with several, while it is edited. */
export interface QuestionDraft {
  type: QuestionType;
  content: Question['content'];
  validation: object;
  feedback?: QuestionFeedback;
}

/** The answer key of an exercise with several questions, by question id. */
export type QuestionSetValidation = { questions: Record<string, object> };

/** The questions of an exercise with several, each with its answer key and messages. */
export function getQuestions({ content, validation, feedback }: ExerciseDraft): Array<QuestionDraft & { id: string }> {
  return (content as QuestionSetContent).questions.map((question) => ({
    ...question,
    validation: (validation as QuestionSetValidation).questions[question.id],
    feedback: feedback?.questions?.[question.id],
  }));
}

type ExerciseDraft = Pick<EditableExercise, 'content' | 'validation' | 'feedback'>;

/**
 * Whether the name, every text the exercise's type requires and every optional text that was entered have English,
 * without which the server refuses the exercise with a message about its JSON.
 */
export function hasEnglishTexts({ names, exerciseType, content, feedback }: EditableExercise): boolean {
  const { required, optional } = getTexts(exerciseType, content);
  return (
    hasEnglish(names) &&
    required.every(hasEnglish) &&
    [...optional, ...getFeedbackTexts(feedback)].every(isOptionalTextComplete)
  );
}

function getFeedbackTexts(feedback: ExerciseFeedback | undefined): Array<LocalizedText | undefined> {
  return [
    feedback?.correct,
    feedback?.incorrect,
    ...Object.values(feedback?.options ?? {}),
    ...Object.values(feedback?.questions ?? {}).flatMap(getFeedbackTexts),
  ];
}

/**
 * Gives the error of a text that has no English, once errors are shown. An optional text needs English only when it
 * was entered.
 */
export function useEnglishTextError(showErrors = false) {
  const { t } = useTranslation();
  return (text: LocalizedText | undefined, { optional = false } = {}) =>
    showErrors && !(optional ? isOptionalTextComplete(text) : hasEnglish(text))
      ? t('enterEnglishText', 'Enter the text in English')
      : undefined;
}

/** An optional text is complete when it is absent, has English, or is empty and kept as an empty English text. */
function isOptionalTextComplete(text: LocalizedText | undefined) {
  return text === undefined || hasEnglish(text) || isEmptyEnglishText(text);
}

/**
 * The value of an empty text that the schema needs, which requires an English key. The grader reads it as left out.
 */
export const emptyEnglishText: LocalizedText = { en: '' };

function isEmptyEnglishText(text: LocalizedText) {
  return 'en' in text && Object.values(text).every((value) => !value.trim());
}

type Texts = { required: Array<LocalizedText | undefined>; optional: Array<LocalizedText | undefined> };

function getTexts(exerciseType: ExerciseType, content: unknown): Texts {
  const { instructions, hint } = content as BaseExerciseContent;
  switch (exerciseType) {
    case 'MULTIPLE_CHOICE': {
      const { question, options } = content as MultipleChoiceContent;
      return { required: [question, ...options.map((option) => option.text)], optional: [hint] };
    }
    case 'TRUE_FALSE':
      return { required: [(content as TrueFalseContent).statement], optional: [] };
    case 'FILL_IN_BLANK': {
      const { text, options } = content as FillInBlankContent;
      return { required: [text, ...options], optional: [instructions, hint] };
    }
    case 'MATCHING': {
      const { leftItems, rightItems } = content as MatchingContent;
      return {
        required: [instructions, ...leftItems.map((item) => item.text), ...rightItems.map((item) => item.text)],
        optional: [],
      };
    }
    case 'ORDERING':
      return { required: [instructions, ...(content as OrderingContent).items.map((item) => item.text)], optional: [] };
    case 'CONCEPT_CREATION': {
      // A field left empty means the concept must not have it, so only the list items, which are removed rather than
      // left empty, are required. A new exercise starts with empty instructions and name, which need English or none.
      const { name, description, setMembers, codedProperties } = (content as ConceptCreationContent).requirements;
      return {
        required: [
          ...(name?.synonyms ?? []),
          ...(name?.searchTerms ?? []),
          ...(setMembers ?? []).map((member) => member.conceptName),
          ...(codedProperties ?? []).map((property) => property.conceptName),
        ],
        optional: [instructions, hint, name?.primary, name?.shortName, description],
      };
    }
    case 'FORM_CREATION': {
      // The grader finds the form by its name and its pages, sections and questions by their titles and ids, so these
      // are required; the server requires each question's label too.
      const { name, description, pages } = (content as FormCreationContent).requirements;
      const concepts = pages.flatMap((page) =>
        page.sections.flatMap((section) => section.questions.map((question) => question.questionOptions.concept)),
      );
      return {
        required: [
          name,
          description,
          ...pages.flatMap((page) => [
            page.label,
            ...page.sections.flatMap((section) => [
              section.label,
              ...section.questions.flatMap((question) => [question.id, question.label]),
            ]),
          ]),
          // Students look a concept up by its name.
          ...concepts.filter((concept) => concept.id.trim()).map((concept) => concept.name),
        ],
        optional: [instructions, hint, ...concepts.map((concept) => concept.name)],
      };
    }
    case 'QUESTION_SET': {
      const texts = (content as QuestionSetContent).questions.map((question) =>
        getTexts(question.type, question.content),
      );
      return {
        required: texts.flatMap((question) => question.required),
        optional: [instructions, hint, ...texts.flatMap((question) => question.optional)],
      };
    }
    // The names of its concepts come from the dictionary.
    case 'CLINIC_TASK':
      return { required: [], optional: [instructions, hint] };
  }
}

/**
 * The content as students would see it. The editor keeps an ordering exercise's items in answer order, while the server
 * stores them shuffled out of that order, and a matching exercise's right items shuffled off their matches' rows. The
 * preview shows a saved exercise's order. While the items or the answer have unsaved changes, it shuffles the ordering
 * items so that none is in its answer position, and the right items as the server does.
 */
export function getPreviewContent(draft: ExerciseContent, saved: ExerciseContent | undefined): unknown {
  const hasSavedAnswer =
    saved?.exerciseType === draft.exerciseType && JSON.stringify(saved.validation) === JSON.stringify(draft.validation);
  if (draft.exerciseType === 'ORDERING') {
    // The editor writes the items in the correct order.
    const content = draft.content as OrderingContent;
    const savedIds = hasSavedAnswer ? (saved.content as OrderingContent).items.map((item) => item.id) : [];
    const ids = hasSameIds(savedIds, content.items)
      ? savedIds
      : offTheirPositions(content.items.map((item) => item.id));
    return { ...content, items: ids.map((id) => content.items.find((item) => item.id === id)) };
  }
  if (draft.exerciseType === 'MATCHING') {
    const content = draft.content as MatchingContent;
    const correctMatches = (draft.validation as { correctMatches: Record<string, string> }).correctMatches;
    const savedIds = hasSavedAnswer ? (saved.content as MatchingContent).rightItems.map((item) => item.id) : [];
    const ids = hasSameIds(savedIds, content.rightItems)
      ? savedIds
      : offTheirRows(
          content.rightItems.map((item) => item.id),
          content.leftItems.map((item) => correctMatches[item.id]),
        );
    return { ...content, rightItems: ids.map((id) => content.rightItems.find((item) => item.id === id)) };
  }
  if (draft.exerciseType === 'QUESTION_SET') {
    const savedQuestions = saved?.exerciseType === 'QUESTION_SET' ? getQuestions(saved) : [];
    return {
      ...draft.content,
      questions: getQuestions(draft).map(({ id, type, content, validation }) => {
        const savedQuestion = savedQuestions.find((question) => question.id === id);
        return {
          id,
          type,
          content: getPreviewContent(
            { exerciseType: type, content, validation },
            savedQuestion && { ...savedQuestion, exerciseType: savedQuestion.type },
          ),
        };
      }),
    };
  }
  return draft.content;
}

function hasSameIds(ids: Array<string>, items: Array<{ id: string }>) {
  return ids.length === items.length && items.every((item) => ids.includes(item.id));
}

function shuffled<T>(values: Array<T>): Array<T> {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** The ids shuffled so that none is at its position in the correct order, when there are two or more. */
function offTheirPositions(correctOrder: Array<string>) {
  const ids = shuffled(correctOrder);
  // A swap with the next id moves both off their positions, as no two ids share a position.
  for (let i = 0; i < ids.length && ids.length > 1; i++) {
    if (ids[i] === correctOrder[i]) {
      const next = (i + 1) % ids.length;
      [ids[i], ids[next]] = [ids[next], ids[i]];
    }
  }
  return ids;
}

/**
 * The right items' ids shuffled so that none sits on the row of the left item it matches, as the server arranges them.
 * Only when every row's left item matches the same right item and there is no other right item to swap with does it
 * stay beside its match.
 */
function offTheirRows(rightIds: Array<string>, rowMatches: Array<string | undefined>) {
  const ids = shuffled(rightIds);
  for (let row = 0; row < Math.min(rowMatches.length, ids.length); row++) {
    const match = rowMatches[row];
    if (match === undefined || match !== ids[row]) {
      continue;
    }
    const other = ids.findIndex((_, index) => index >= rowMatches.length || rowMatches[index] !== match);
    if (other >= 0) {
      [ids[row], ids[other]] = [ids[other], ids[row]];
    }
  }
  return ids;
}

export type ExerciseContent = Pick<EditableExercise, 'exerciseType' | 'content' | 'validation'>;

/** The content and correct answer of a new exercise of the type, in the shapes the exercise schemas require. */
export function createExerciseContent(exerciseType: ExerciseType): ExerciseContent {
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
        // No answer is chosen for the author, who might otherwise save an exercise graded against an answer they never picked.
        validation: { correctAnswers: [] },
      };
    case 'TRUE_FALSE':
      return { exerciseType, content: { statement: {} }, validation: {} };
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
      return { exerciseType, content: { requirements: {} } };
    case 'FORM_CREATION':
      return {
        exerciseType,
        content: {
          requirements: { name: {}, description: {}, version: '1.0', encounterType: '', pages: [] },
        },
      };
    case 'QUESTION_SET': {
      const { content, validation } = createExerciseContent('MULTIPLE_CHOICE');
      const question = { type: 'MULTIPLE_CHOICE', content } as Omit<Question, 'id'>;
      return {
        exerciseType,
        content: {
          questions: [
            { ...question, id: 'q1' },
            { ...question, id: 'q2' },
          ] as Array<Question>,
        },
        validation: { questions: { q1: validation, q2: validation } },
      };
    }
    case 'CLINIC_TASK':
      return {
        exerciseType,
        content: { requirements: { patient: { givenName: '', familyName: '' } } } satisfies ClinicTaskContent,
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

/**
 * The prefix with the smallest number that makes an id of its own. Left matching items have the plain number, and the
 * questions of an exercise with several one like "q1".
 */
export function nextNumberId(ids: string[], prefix = '') {
  let number = 1;
  while (ids.includes(`${prefix}${number}`)) {
    number++;
  }
  return `${prefix}${number}`;
}

/**
 * The first letter that none of the ids is. Multiple choice options and right matching items have these ids, so there
 * can be 26 of them at most.
 */
export function nextLetterId(ids: string[]) {
  return 'abcdefghijklmnopqrstuvwxyz'.split('').find((letter) => !ids.includes(letter));
}
