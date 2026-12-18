import { useTranslation } from 'react-i18next';
import { type ExerciseType } from '../types';

/** The name of each exercise type, in the user's language. */
export function useExerciseTypeLabels(): Record<ExerciseType, string> {
  const { t } = useTranslation();
  return {
    MULTIPLE_CHOICE: t('multipleChoice', 'Multiple choice'),
    TRUE_FALSE: t('trueFalse', 'True or false'),
    FILL_IN_BLANK: t('fillInBlank', 'Fill in the blank'),
    MATCHING: t('matching', 'Matching'),
    ORDERING: t('ordering', 'Ordering'),
    CONCEPT_CREATION: t('conceptCreation', 'Concept creation'),
    FORM_CREATION: t('formCreation', 'Form creation'),
  };
}
