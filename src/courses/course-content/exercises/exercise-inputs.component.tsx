import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  type ClinicTaskResponse,
  type ConceptCreationResponse,
  type Exercise,
  type ExerciseAttempt,
  type FormCreationResponse,
  type QuestionSetResponse,
} from '../../../types';
import { type AnswerInputProps } from './answer-input';
import ClinicTask from './clinic-task.component';
import ConceptCreation from './concept-creation.component';
import FormCreation from './form-creation.component';
import QuestionInputs, { QuestionImage, type SingleQuestion } from './question-inputs.component';
import QuestionSet from './question-set.component';
import styles from './exercise-viewer.scss';

/** Whether the exercise is a task in OpenMRS, which is checked against what the student created there. */
export function isPractical({ exerciseType }: Pick<Exercise, 'exerciseType'>) {
  return exerciseType === 'CONCEPT_CREATION' || exerciseType === 'FORM_CREATION' || exerciseType === 'CLINIC_TASK';
}

/** The question of an exercise with one, or undefined for every other exercise. */
export function getSingleQuestion(exercise: Exercise) {
  return isPractical(exercise) || exercise.exerciseType === 'QUESTION_SET'
    ? undefined
    : ({ type: exercise.exerciseType, content: exercise.content } as SingleQuestion);
}

interface ExerciseInputsProps extends Omit<AnswerInputProps<unknown, unknown>, 'content'> {
  exercise: Exercise;
  shuffleSeed: string;
  /** The attempt whose results an exercise with several questions shows with each of them. */
  gradedAttempt?: Pick<ExerciseAttempt, 'questions' | 'correctAnswer' | 'response'>;
  /** Whether the inputs cannot be used for now, such as while the answer is being submitted. */
  disabled?: boolean;
}

/** The exercise's image with the inputs for its type. */
const ExerciseInputs: React.FC<ExerciseInputsProps> = ({
  exercise,
  shuffleSeed,
  initialResponse,
  gradedAttempt,
  disabled,
  ...props
}) => {
  const { t } = useTranslation();
  const question = getSingleQuestion(exercise);

  const renderInputs = () => {
    if (question) {
      return (
        <QuestionInputs question={question} shuffleSeed={shuffleSeed} initialResponse={initialResponse} {...props} />
      );
    }
    switch (exercise.exerciseType) {
      case 'QUESTION_SET':
        return (
          <QuestionSet
            content={exercise.content}
            shuffleSeed={shuffleSeed}
            initialResponse={initialResponse as QuestionSetResponse}
            grade={gradedAttempt}
            gradedResponse={gradedAttempt?.response as QuestionSetResponse}
            correctAnswer={gradedAttempt?.correctAnswer as QuestionSetResponse}
            {...props}
          />
        );
      case 'CONCEPT_CREATION':
        return (
          <ConceptCreation
            content={exercise.content}
            initialResponse={initialResponse as ConceptCreationResponse}
            decimalSeparator={exercise.decimalSeparator}
            {...props}
          />
        );
      case 'FORM_CREATION':
        return (
          <FormCreation
            content={exercise.content}
            initialResponse={initialResponse as FormCreationResponse}
            {...props}
          />
        );
      case 'CLINIC_TASK':
        return (
          <ClinicTask content={exercise.content} initialResponse={initialResponse as ClinicTaskResponse} {...props} />
        );
      default:
        return (
          <p className={styles.unknownType}>
            {t('unknownExerciseType', 'Unknown exercise type: {{type}}', {
              type: (exercise as { exerciseType: string }).exerciseType,
            })}
          </p>
        );
    }
  };

  return (
    <fieldset className={styles.exerciseSection} disabled={disabled}>
      <QuestionImage content={exercise.content} />
      {renderInputs()}
    </fieldset>
  );
};

export default ExerciseInputs;
