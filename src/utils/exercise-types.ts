import { useTranslation } from 'react-i18next';
import { type ClinicCondition, type ClinicTaskRequirements, type ExerciseType } from '../types';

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
    QUESTION_SET: t('questionSet', 'Several questions'),
    CLINIC_TASK: t('clinicTask', 'Clinic task'),
  };
}

type NumericLimit = 'hiAbsolute' | 'hiCritical' | 'hiNormal' | 'lowNormal' | 'lowCritical' | 'lowAbsolute';

/** The limits of a numeric concept with their names, in the order the concept form of Legacy Admin shows them. */
export function useNumericLimits(): Array<{ key: NumericLimit; label: string }> {
  const { t } = useTranslation();
  return [
    { key: 'hiAbsolute', label: t('absoluteHigh', 'Absolute high') },
    { key: 'hiCritical', label: t('criticalHigh', 'Critical high') },
    { key: 'hiNormal', label: t('normalHigh', 'Normal high') },
    { key: 'lowNormal', label: t('normalLow', 'Normal low') },
    { key: 'lowCritical', label: t('criticalLow', 'Critical low') },
    { key: 'lowAbsolute', label: t('absoluteLow', 'Absolute low') },
  ];
}

/** The names of the sexes and clinical statuses that a clinic task can ask for, as O3 names them. */
export function useClinicTaskLabels(): {
  genders: Record<ClinicTaskRequirements['patient']['gender'], string>;
  statuses: Record<ClinicCondition['status'], string>;
} {
  const { t } = useTranslation();
  return {
    genders: {
      F: t('female', 'Female'),
      M: t('male', 'Male'),
      O: t('otherSex', 'Other'),
      U: t('unknownSex', 'Unknown'),
    },
    statuses: { ACTIVE: t('active', 'Active'), INACTIVE: t('inactive', 'Inactive') },
  };
}
