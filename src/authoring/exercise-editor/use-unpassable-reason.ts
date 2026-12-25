import { useTranslation } from 'react-i18next';
import {
  type BaseExerciseContent,
  type ClinicTaskContent,
  type ConceptCreationContent,
  type FillInBlankContent,
  type FormCreationContent,
  type MatchingContent,
  type MultipleChoiceContent,
} from '../../types';
import { useLanguageName } from '../../utils/content-language';
import { formatList } from '../../utils/helpers';
import { type EditableExercise } from '../authoring.resource';
import { isClinicTaskComplete } from './clinic-task-form.component';
import { hasCompleteMappings, hasValidLimits } from './concept-creation-form.component';
import { getQuestions, hasEnglishTexts, type QuestionDraft } from './exercise-content';
import {
  getRepeatedOptions,
  getTranslationsWithOtherBlanks,
  hasAnswerForEveryBlank,
} from './fill-in-blank-form.component';
import { hasRequiredFormDetails } from './form-creation-form.component';
import { hasMatchForEveryLeftItem } from './matching-form.component';
import { hasCorrectOption } from './multiple-choice-form.component';
import { isQuestionImageComplete } from './question-image-field.component';
import { MIN_QUESTIONS } from './question-set-form.component';
import { hasRightAnswer } from './true-false-form.component';

/** Gives the function that says why no student could get the exercise right, if that is so. */
export function useUnpassableReason(): (exercise: EditableExercise) => string | undefined {
  const { t } = useTranslation();
  const languageName = useLanguageName();

  const getQuestionReason = ({ type, content, validation }: QuestionDraft): string | undefined => {
    switch (type) {
      case 'MULTIPLE_CHOICE':
        return hasCorrectOption(content as MultipleChoiceContent, validation as never)
          ? undefined
          : t('chooseCorrectOption', 'Choose the correct option.');
      case 'TRUE_FALSE':
        return hasRightAnswer(validation)
          ? undefined
          : t('chooseTrueOrFalse', 'Choose whether the statement is true or false.');
      case 'FILL_IN_BLANK': {
        const blanks = content as FillInBlankContent;
        if (!hasAnswerForEveryBlank(blanks, validation as never)) {
          return t('chooseAnswerForEveryBlank', 'Choose the correct answer for every blank.');
        }
        if (blanks.options.some((option) => !option.en?.trim())) {
          return t('enterEnglishOfEveryOption', 'Enter the English text of every option, which students answer with.');
        }
        if (getRepeatedOptions(blanks).length > 0) {
          return t('giveOptionsOwnText', 'Give each option its own English text.');
        }
        const languages = getTranslationsWithOtherBlanks(blanks);
        return languages.length > 0
          ? t('translationBlanksDiffer', 'Use the blanks of the English text in each translation: {{languages}}.', {
              languages: formatList(languages.map(languageName)),
              interpolation: { escapeValue: false },
            })
          : undefined;
      }
      case 'MATCHING':
        return hasMatchForEveryLeftItem(content as MatchingContent, validation as never)
          ? undefined
          : t('chooseMatchForEveryItem', 'Choose the match of every item in the first column.');
      default:
        return undefined;
    }
  };

  const getAnswerReason = (exercise: EditableExercise) => {
    const { exerciseType, content, validation } = exercise;
    switch (exerciseType) {
      case 'QUESTION_SET': {
        const questions = getQuestions(exercise);
        if (questions.length < MIN_QUESTIONS) {
          return t('addSecondQuestion', 'Add at least two questions, or choose the type of a single question.');
        }
        const reasons = questions.map(getQuestionReason);
        const index = reasons.findIndex(Boolean);
        return index === -1
          ? undefined
          : t('questionProblem', 'Question {{number}}: {{problem}}', {
              number: index + 1,
              problem: reasons[index],
              interpolation: { escapeValue: false },
            });
      }
      case 'FORM_CREATION':
        return hasRequiredFormDetails(content as FormCreationContent)
          ? undefined
          : t(
              'enterFormDetails',
              'Enter the encounter type, the English description and a version that starts with a digit. Students cannot save a form without them.',
            );
      case 'CONCEPT_CREATION':
      case 'CLINIC_TASK':
        return undefined;
      default:
        return getQuestionReason({ type: exerciseType, content: content as QuestionDraft['content'], validation });
    }
  };

  return (exercise) => {
    const { exerciseType, content } = exercise;
    const contents = [
      content,
      ...(exerciseType === 'QUESTION_SET' ? getQuestions(exercise).map((q) => q.content) : []),
    ];
    const isComplete =
      hasEnglishTexts(exercise) &&
      contents.every((item) => isQuestionImageComplete((item as BaseExerciseContent).image)) &&
      (exerciseType !== 'CONCEPT_CREATION' ||
        (hasCompleteMappings(content as ConceptCreationContent) &&
          hasValidLimits(content as ConceptCreationContent))) &&
      (exerciseType !== 'CLINIC_TASK' || isClinicTaskComplete(content as ClinicTaskContent));
    return (
      getAnswerReason(exercise) ??
      (isComplete ? undefined : t('lessonIncompleteDetail', 'Fix the marked fields, then save again.'))
    );
  };
}
