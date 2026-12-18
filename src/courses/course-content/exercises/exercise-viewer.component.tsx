import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useContentLanguage } from '../../../utils/content-language';
import { Button, InlineNotification, SkeletonText } from '@carbon/react';
import { ErrorState, showSnackbar } from '@openmrs/esm-framework';
import { startExerciseAttempt, submitExerciseAttempt, useExerciseAttempts } from '../../../resources/attempt.resource';
import { useExercise } from '../../../resources/exercise.resource';
import {
  type ConceptCreationResponse,
  type CourseEnrollment,
  type Exercise,
  type ExerciseAttempt,
  type FillInBlankResponse,
  type FormCreationResponse,
  type MatchingResponse,
  type MultipleChoiceResponse,
  type OrderingResponse,
  type TrueFalseResponse,
} from '../../../types';
import { getErrorMessage, getLocalizedText } from '../../../utils/helpers';
import ConceptCreation from './concept-creation.component';
import FillInBlank from './fill-in-blank.component';
import FormCreation from './form-creation.component';
import Matching from './matching.component';
import MultipleChoice from './multiple-choice.component';
import Ordering from './ordering.component';
import TrueFalse from './true-false.component';
import styles from './exercise-viewer.scss';

interface ExerciseViewerProps {
  exerciseUuid: string;
  enrollment: CourseEnrollment;
  mutateEnrollment: () => void;
}

const ExerciseViewer: React.FC<ExerciseViewerProps> = ({ exerciseUuid, enrollment, mutateEnrollment }) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  // The student's answer, or null until it is complete enough to submit.
  const [response, setResponse] = useState<unknown>(null);
  // The reply to the last submission, which alone lists why the answer is wrong.
  const [submission, setSubmission] = useState<ExerciseAttempt | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const { exercise, isLoading: isLoadingExercise, error: exerciseError } = useExercise(exerciseUuid);
  const {
    attempts,
    mutate: mutateAttempts,
    isLoading: isLoadingAttempts,
    error: attemptsError,
  } = useExerciseAttempts(enrollment.uuid, exerciseUuid);
  // An author can change the exercise while the student has it open. The answer then starts over, since its
  // items may no longer exist.
  const contentKey = exercise ? JSON.stringify(exercise.content) : '';
  const [answeredContentKey, setAnsweredContentKey] = useState(contentKey);
  if (contentKey !== answeredContentKey) {
    setAnsweredContentKey(contentKey);
    setResponse(null);
  }
  const isLoading = isLoadingExercise || isLoadingAttempts;
  const error = exerciseError ?? attemptsError;

  const openAttemptUuid = attempts.find((attempt) => attempt.status === 'IN_PROGRESS')?.uuid;
  const lastCompleted = attempts.find((attempt) => attempt.status === 'COMPLETED');
  const gradedAttempt = submission?.uuid === lastCompleted?.uuid ? submission : lastCompleted;
  const isFinished = gradedAttempt != null && (gradedAttempt.correct || !gradedAttempt.allowRetry);
  const hasFailedAttempt = gradedAttempt != null && !gradedAttempt.correct;
  const isStarted = openAttemptUuid != null || isFinished;

  if (isLoading) {
    return (
      <article className={styles.exerciseContainer} aria-busy="true">
        <SkeletonText heading />
        <SkeletonText paragraph lineCount={3} />
      </article>
    );
  }

  if (error) {
    return <ErrorState headerTitle={t('exercise', 'Exercise')} error={error} />;
  }

  if (!exercise) {
    return (
      <InlineNotification
        kind="error"
        title={t('exerciseNotFound', 'Exercise not found')}
        lowContrast
        hideCloseButton
      />
    );
  }

  const handleStartExercise = async () => {
    setIsBusy(true);
    try {
      await startExerciseAttempt(enrollment.uuid, exercise.uuid);
      await mutateAttempts();
    } catch (error) {
      showSnackbar({
        title: t('failedToStartExercise', 'Failed to start exercise'),
        subtitle: getErrorMessage(error, ''),
        kind: 'error',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleSubmit = async () => {
    setIsBusy(true);
    try {
      const { data } = await submitExerciseAttempt(enrollment.uuid, openAttemptUuid, response);
      setSubmission(data);
      setResponse(null);
      await mutateAttempts();
      if (data.correct || !data.allowRetry) {
        mutateEnrollment();
      }
    } catch (error) {
      showSnackbar({
        title: t('failedToSubmitExercise', 'Failed to submit exercise'),
        subtitle: getErrorMessage(error, ''),
        kind: 'error',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const instructions = getLocalizedText(language, exercise.content.instructions);
  const hint = getLocalizedText(language, exercise.content.hint);

  return (
    <article className={styles.exerciseContainer}>
      <h1>{exercise.name}</h1>

      {isStarted && instructions && (
        <section className={styles.instructionsSection}>
          <p className={styles.instructions}>{instructions}</p>
        </section>
      )}

      {isStarted && (
        <section className={styles.exerciseSection}>
          <ExerciseInputs
            // A new attempt, the finished one or changed content starts the inputs over.
            key={`${isFinished ? lastCompleted?.uuid : openAttemptUuid}:${contentKey}`}
            exercise={exercise}
            onResponseChange={setResponse}
            submittedResponse={isFinished ? lastCompleted?.response : undefined}
            readOnly={isFinished || isBusy}
          />
        </section>
      )}

      {openAttemptUuid && (
        <Button kind="primary" size="md" onClick={handleSubmit} disabled={!response || isBusy}>
          {isBusy ? t('submitting', 'Submitting...') : t('submit', 'Submit')}
        </Button>
      )}

      {!isStarted && (
        <Button kind="primary" size="md" onClick={handleStartExercise} disabled={isBusy}>
          {hasFailedAttempt ? t('retryExercise', 'Retry exercise') : t('startExercise', 'Start exercise')}
        </Button>
      )}

      <section className={styles.feedbackSection}>
        {hint && hasFailedAttempt && (
          <InlineNotification kind="info" title={t('hint', 'Hint')} subtitle={hint} lowContrast hideCloseButton />
        )}

        {hasFailedAttempt && gradedAttempt.feedback && (
          <InlineNotification
            kind="error"
            title={t('feedback', 'Feedback')}
            subtitle={gradedAttempt.feedback}
            lowContrast
            hideCloseButton
          />
        )}

        {hasFailedAttempt && gradedAttempt.evaluationErrors?.length > 0 && (
          <InlineNotification
            kind="error"
            title={t('feedback', 'Feedback')}
            subtitle={gradedAttempt.evaluationErrors.join('\n')}
            lowContrast
            hideCloseButton
            className={styles.errorWithWhitespace}
          />
        )}

        {isFinished && hasFailedAttempt && (
          <InlineNotification
            kind="info"
            title={t('noAttemptsLeft', 'No attempts left')}
            subtitle={t('continueWithCourse', 'You can continue with the course.')}
            lowContrast
            hideCloseButton
          />
        )}

        {gradedAttempt?.correct && (
          <InlineNotification
            kind="success"
            title={t('correctAnswer', 'Correct answer!')}
            subtitle={gradedAttempt.feedback}
            lowContrast
            hideCloseButton
          />
        )}
      </section>
    </article>
  );
};

/** The exercise as students see it once they start it, for an author's preview. Nothing is submitted or graded. */
export const ExercisePreview: React.FC<{ exercise: Exercise }> = ({ exercise }) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const instructions = getLocalizedText(language, exercise.content.instructions);

  return (
    <article className={styles.exerciseContainer}>
      <h1>{exercise.name}</h1>
      {instructions && (
        <section className={styles.instructionsSection}>
          <p className={styles.instructions}>{instructions}</p>
        </section>
      )}
      <section className={styles.exerciseSection}>
        <ExerciseInputs
          exercise={exercise}
          onResponseChange={() => {}}
          submittedResponse={undefined}
          readOnly={false}
        />
      </section>
      <p className={styles.previewNote}>{t('previewNotGraded', 'Answers are not checked in the preview.')}</p>
    </article>
  );
};

interface ExerciseInputsProps {
  exercise: Exercise;
  onResponseChange: (response: unknown) => void;
  /** The answer saved with the finished attempt, in the shape the exercise's type gives. */
  submittedResponse: unknown;
  /** Shows the answer without letting the student change it. */
  readOnly: boolean;
}

/** Renders the inputs for the exercise's type. */
const ExerciseInputs: React.FC<ExerciseInputsProps> = ({ exercise, onResponseChange, submittedResponse, readOnly }) => {
  const { t } = useTranslation();
  // Kept as a string for exercise types this version does not know, which the API may still return.
  const exerciseType: string = exercise.exerciseType;
  const props = { onResponseChange, readOnly };

  switch (exercise.exerciseType) {
    case 'MULTIPLE_CHOICE':
      return (
        <MultipleChoice
          content={exercise.content}
          submittedResponse={submittedResponse as MultipleChoiceResponse}
          {...props}
        />
      );
    case 'TRUE_FALSE':
      return (
        <TrueFalse content={exercise.content} submittedResponse={submittedResponse as TrueFalseResponse} {...props} />
      );
    case 'FILL_IN_BLANK':
      return (
        <FillInBlank
          content={exercise.content}
          submittedResponse={submittedResponse as FillInBlankResponse}
          {...props}
        />
      );
    case 'MATCHING':
      return (
        <Matching content={exercise.content} submittedResponse={submittedResponse as MatchingResponse} {...props} />
      );
    case 'ORDERING':
      return (
        <Ordering content={exercise.content} submittedResponse={submittedResponse as OrderingResponse} {...props} />
      );
    case 'CONCEPT_CREATION':
      return (
        <ConceptCreation
          content={exercise.content}
          submittedResponse={submittedResponse as ConceptCreationResponse}
          {...props}
        />
      );
    case 'FORM_CREATION':
      return (
        <FormCreation
          content={exercise.content}
          submittedResponse={submittedResponse as FormCreationResponse}
          {...props}
        />
      );
    default:
      return (
        <p className={styles.unknownType}>
          {t('unknownExerciseType', 'Unknown exercise type: {{type}}', { type: exerciseType })}
        </p>
      );
  }
};

export default ExerciseViewer;
